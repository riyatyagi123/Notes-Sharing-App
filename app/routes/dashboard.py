import os
from flask import Blueprint, render_template, request, redirect, url_for, flash, jsonify, current_app
from flask_login import login_required, current_user
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash
from PIL import Image, ExifTags
from app.models.note import Note
from app.models.user import User
from extensions import db, limiter

dashboard_bp = Blueprint('dashboard', __name__)

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in current_app.config['ALLOWED_EXTENSIONS']

@dashboard_bp.route('/')
@dashboard_bp.route('/dashboard')
@login_required
def index():
    # Fetch Counts
    total_notes = Note.query.filter_by(user_id=current_user.id, is_deleted=False, is_archived=False).count()
    favorites = Note.query.filter_by(user_id=current_user.id, is_favorite=True, is_deleted=False, is_archived=False).count()
    archived = Note.query.filter_by(user_id=current_user.id, is_archived=True, is_deleted=False).count()
    trash = Note.query.filter_by(user_id=current_user.id, is_deleted=True).count()
    
    # Recent notes (latest 5)
    recent_notes = Note.query.filter_by(
        user_id=current_user.id, 
        is_deleted=False, 
        is_archived=False
    ).order_by(Note.updated_at.desc()).limit(5).all()
    
    return render_template(
        'dashboard.html',
        total_notes=total_notes,
        favorites=favorites,
        archived=archived,
        trash=trash,
        recent_notes=recent_notes,
        active_page='dashboard'
    )

@dashboard_bp.route('/notes')
@login_required
def all_notes():
    page = request.args.get('page', 1, type=int)
    sort_by = request.args.get('sort', 'newest')
    
    query = Note.query.filter_by(user_id=current_user.id, is_deleted=False, is_archived=False)
    
    # Apply Sorting
    if sort_by == 'oldest':
        query = query.order_by(Note.created_at.asc())
    elif sort_by == 'alphabetical':
        query = query.order_by(Note.title.asc())
    else: # newest
        query = query.order_by(Note.created_at.desc())
        
    pagination = query.paginate(page=page, per_page=10, error_out=False)
    
    # Count of all active notes
    total_notes = pagination.total
    
    return render_template(
        'all_notes.html',
        pagination=pagination,
        notes=pagination.items,
        sort_by=sort_by,
        total_notes=total_notes,
        active_page='notes'
    )

@dashboard_bp.route('/favorites')
@login_required
def favorites():
    page = request.args.get('page', 1, type=int)
    query = Note.query.filter_by(user_id=current_user.id, is_favorite=True, is_deleted=False, is_archived=False).order_by(Note.updated_at.desc())
    pagination = query.paginate(page=page, per_page=10, error_out=False)
    
    return render_template(
        'favorites.html',
        pagination=pagination,
        notes=pagination.items,
        active_page='favorites'
    )

@dashboard_bp.route('/archived')
@login_required
def archived():
    page = request.args.get('page', 1, type=int)
    query = Note.query.filter_by(user_id=current_user.id, is_archived=True, is_deleted=False).order_by(Note.updated_at.desc())
    pagination = query.paginate(page=page, per_page=10, error_out=False)
    
    return render_template(
        'archived.html',
        pagination=pagination,
        notes=pagination.items,
        active_page='archived'
    )

@dashboard_bp.route('/trash')
@login_required
def trash():
    page = request.args.get('page', 1, type=int)
    query = Note.query.filter_by(user_id=current_user.id, is_deleted=True).order_by(Note.updated_at.desc())
    pagination = query.paginate(page=page, per_page=10, error_out=False)
    
    return render_template(
        'trash.html',
        pagination=pagination,
        notes=pagination.items,
        active_page='trash'
    )

@dashboard_bp.route('/settings', methods=['GET', 'POST'])
@login_required
@limiter.limit("20 per minute")
def settings():
    if request.method == 'POST':
        action = request.form.get('action')
        
        if action == 'profile':
            name = request.form.get('name', '').strip()
            if not name:
                flash('Name cannot be empty.', 'danger')
                return redirect(url_for('dashboard.settings'))
            
            # Handle Avatar Upload
            avatar_file = request.files.get('avatar')
            if avatar_file and avatar_file.filename != '':
                if allowed_file(avatar_file.filename):
                    filename = secure_filename(f"avatar_user_{current_user.id}.png")
                    filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)
                    
                    try:
                        # Open with PIL, crop square, resize to 150x150, save as PNG
                        img = Image.open(avatar_file)
                        
                        # Handle rotation if metadata exists
                        try:
                            for orientation in ExifTags.TAGS.keys():
                                if ExifTags.TAGS[orientation]=='Orientation':
                                    break
                            exif = img._getexif()
                            if exif is not None:
                                orientation = exif.get(orientation)
                                if orientation == 3:
                                    img = img.rotate(180, expand=True)
                                elif orientation == 6:
                                    img = img.rotate(270, expand=True)
                                elif orientation == 8:
                                    img = img.rotate(90, expand=True)
                        except Exception:
                            pass # metadata read errors, skip orientation
                            
                        # Crop to square
                        width, height = img.size
                        min_size = min(width, height)
                        left = (width - min_size) / 2
                        top = (height - min_size) / 2
                        right = (width + min_size) / 2
                        bottom = (height + min_size) / 2
                        img = img.crop((left, top, right, bottom))
                        img = img.resize((150, 150), Image.Resampling.LANCZOS)
                        img.save(filepath, 'PNG')
                        
                        # Store relative static path in DB
                        current_user.profile_image = f"images/avatars/{filename}"
                    except Exception as e:
                        flash('Failed to process uploaded image. Please ensure it is a valid picture.', 'danger')
                        return redirect(url_for('dashboard.settings'))
                else:
                    flash('Invalid file extension. Allowed extensions are png, jpg, jpeg, gif, svg.', 'danger')
                    return redirect(url_for('dashboard.settings'))
            
            current_user.name = name
            db.session.commit()
            flash('Profile updated successfully!', 'success')
            
        elif action == 'password':
            old_password = request.form.get('old_password')
            new_password = request.form.get('new_password')
            confirm_password = request.form.get('confirm_password')
            
            if not current_user.check_password(old_password):
                flash('Current password is incorrect.', 'danger')
                return redirect(url_for('dashboard.settings'))
                
            if not new_password or len(new_password) < 6:
                flash('New password must be at least 6 characters.', 'danger')
                return redirect(url_for('dashboard.settings'))
                
            if new_password != confirm_password:
                flash('Passwords do not match.', 'danger')
                return redirect(url_for('dashboard.settings'))
                
            current_user.set_password(new_password)
            db.session.commit()
            flash('Password changed successfully!', 'success')
            
        elif action == 'delete_account':
            confirm_email = request.form.get('confirm_email', '').strip().lower()
            if confirm_email != current_user.email.lower():
                flash('Email verification failed. Account was not deleted.', 'danger')
                return redirect(url_for('dashboard.settings'))
                
            user_to_delete = User.query.get(current_user.id)
            # Log out user first
            from flask_login import logout_user
            logout_user()
            
            try:
                db.session.delete(user_to_delete)
                db.session.commit()
                flash('Your account has been permanently deleted.', 'info')
                return redirect(url_for('auth.register'))
            except Exception as e:
                db.session.rollback()
                flash('Failed to delete account. Please contact support.', 'danger')
                return redirect(url_for('dashboard.settings'))
                
        return redirect(url_for('dashboard.settings'))
        
    return render_template(
        'settings.html',
        active_page='settings'
    )
