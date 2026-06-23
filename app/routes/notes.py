from flask import Blueprint, request, jsonify, abort
from flask_login import login_required, current_user
from app.models.note import Note
from extensions import db, limiter

notes_bp = Blueprint('notes', __name__)

@notes_bp.route('/note/create', methods=['POST'])
@login_required
@limiter.limit("60 per minute")
def create_note():
    # Handle both JSON and form data
    if request.is_json:
        data = request.get_json() or {}
        title = data.get('title', '').strip()
        content = data.get('content', '').strip()
    else:
        title = request.form.get('title', '').strip()
        content = request.form.get('content', '').strip()

    # Apply length boundaries
    if len(title) > 200:
        return jsonify({'success': False, 'error': 'Title must be 200 characters or less.'}), 400
    if len(content) > 1000:
        return jsonify({'success': False, 'error': 'Content must be 1000 characters or less.'}), 400

    new_note = Note(
        title=title or 'Untitled Note',
        content=content,
        user_id=current_user.id
    )
    
    try:
        db.session.add(new_note)
        db.session.commit()
        return jsonify({
            'success': True,
            'message': 'Note created successfully',
            'note': new_note.to_dict()
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'error': 'Failed to create note.'}), 500

@notes_bp.route('/note/update/<int:note_id>', methods=['POST'])
@login_required
@limiter.limit("120 per minute")
def update_note(note_id):
    note = Note.query.filter_by(id=note_id, user_id=current_user.id).first_or_404()
    
    if request.is_json:
        data = request.get_json() or {}
        title = data.get('title')
        content = data.get('content')
        is_favorite = data.get('is_favorite')
        is_archived = data.get('is_archived')
    else:
        title = request.form.get('title')
        content = request.form.get('content')
        is_favorite = request.form.get('is_favorite')
        is_archived = request.form.get('is_archived')
        
    if title is not None:
        if len(title.strip()) > 200:
            return jsonify({'success': False, 'error': 'Title is too long.'}), 400
        note.title = title.strip() or 'Untitled Note'
        
    if content is not None:
        if len(content) > 1000:
            return jsonify({'success': False, 'error': 'Content is too long.'}), 400
        note.content = content
        
    if is_favorite is not None:
        note.is_favorite = bool(is_favorite)
        
    if is_archived is not None:
        # If archiving, remove deleted flag
        note.is_archived = bool(is_archived)
        if note.is_archived:
            note.is_deleted = False

    try:
        db.session.commit()
        return jsonify({
            'success': True,
            'message': 'Note updated successfully',
            'note': note.to_dict()
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'error': 'Failed to update note.'}), 500

@notes_bp.route('/note/delete/<int:note_id>', methods=['POST'])
@login_required
def delete_note(note_id):
    note = Note.query.filter_by(id=note_id, user_id=current_user.id).first_or_404()
    
    # If already in trash, delete permanently
    if note.is_deleted:
        try:
            db.session.delete(note)
            db.session.commit()
            return jsonify({
                'success': True,
                'message': 'Note permanently deleted'
            })
        except Exception as e:
            db.session.rollback()
            return jsonify({'success': False, 'error': 'Failed to delete permanently.'}), 500
            
    # Else, move to trash
    note.is_deleted = True
    note.is_favorite = False # Unstar when deleted
    try:
        db.session.commit()
        return jsonify({
            'success': True,
            'message': 'Moved to trash',
            'note': note.to_dict()
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'error': 'Failed to move to trash.'}), 500

@notes_bp.route('/note/archive/<int:note_id>', methods=['POST'])
@login_required
def archive_note(note_id):
    note = Note.query.filter_by(id=note_id, user_id=current_user.id).first_or_404()
    
    note.is_archived = not note.is_archived
    if note.is_archived:
        note.is_deleted = False
        
    try:
        db.session.commit()
        status = 'Moved to archive' if note.is_archived else 'Restored from archive'
        return jsonify({
            'success': True,
            'message': status,
            'note': note.to_dict()
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'error': 'Failed to archive note.'}), 500

@notes_bp.route('/note/favorite/<int:note_id>', methods=['POST'])
@login_required
def favorite_note(note_id):
    note = Note.query.filter_by(id=note_id, user_id=current_user.id).first_or_404()
    
    note.is_favorite = not note.is_favorite
    try:
        db.session.commit()
        status = 'Added to favorites' if note.is_favorite else 'Removed from favorites'
        return jsonify({
            'success': True,
            'message': status,
            'note': note.to_dict()
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'error': 'Failed to update favorite status.'}), 500

@notes_bp.route('/note/restore/<int:note_id>', methods=['POST'])
@login_required
def restore_note(note_id):
    note = Note.query.filter_by(id=note_id, user_id=current_user.id).first_or_404()
    
    note.is_deleted = False
    note.is_archived = False
    try:
        db.session.commit()
        return jsonify({
            'success': True,
            'message': 'Note restored successfully',
            'note': note.to_dict()
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'error': 'Failed to restore note.'}), 500

@notes_bp.route('/trash/empty', methods=['POST'])
@login_required
def empty_trash():
    try:
        deleted_count = Note.query.filter_by(user_id=current_user.id, is_deleted=True).delete()
        db.session.commit()
        return jsonify({
            'success': True,
            'message': f'Trash emptied. {deleted_count} notes permanently deleted.'
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'error': 'Failed to empty trash.'}), 500

@notes_bp.route('/search', methods=['GET'])
@login_required
def search():
    query = request.args.get('q', '').strip()
    
    # Base query for user's notes
    notes_query = Note.query.filter_by(user_id=current_user.id)
    
    # Filter only non-deleted, non-archived notes for general search
    # But let's allow scoping searches via standard parameter if needed,
    # though standard is searching active notes.
    scope = request.args.get('scope', 'active')
    
    if scope == 'favorites':
        notes_query = notes_query.filter_by(is_favorite=True, is_deleted=False, is_archived=False)
    elif scope == 'archived':
        notes_query = notes_query.filter_by(is_archived=True, is_deleted=False)
    elif scope == 'trash':
        notes_query = notes_query.filter_by(is_deleted=True)
    else:
        notes_query = notes_query.filter_by(is_deleted=False, is_archived=False)
        
    if query:
        # Search title and content case-insensitively
        notes_query = notes_query.filter(
            (Note.title.ilike(f'%{query}%')) | (Note.content.ilike(f'%{query}%'))
        )
        
    # Order by newest first
    notes = notes_query.order_by(Note.created_at.desc()).all()
    
    return jsonify({
        'success': True,
        'notes': [note.to_dict() for note in notes]
    })
