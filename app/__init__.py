import os
import datetime
from flask import Flask, render_template
from config import Config
from extensions import db, migrate, login_manager, csrf, limiter

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    
    # Ensure upload and instance directories exist
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    os.makedirs(app.instance_path, exist_ok=True)
    
    # Initialize extensions
    db.init_app(app)
    migrate.init_app(app, db)
    login_manager.init_app(app)
    csrf.init_app(app)
    limiter.init_app(app)
    
    # Setup login configurations
    login_manager.login_view = 'auth.login'
    login_manager.login_message = 'Please log in to access this page.'
    login_manager.login_message_category = 'warning'
    
    # Import and register models (required for Flask-Migrate)
    from app.models.user import User
    from app.models.note import Note
    
    @login_manager.user_loader
    def load_user(user_id):
        return User.query.get(int(user_id))
    
    # Register blueprints
    from app.routes.auth import auth_bp
    from app.routes.notes import notes_bp
    from app.routes.dashboard import dashboard_bp
    
    app.register_blueprint(auth_bp)
    app.register_blueprint(notes_bp)
    app.register_blueprint(dashboard_bp)
    
    # Context processor for header content (date, greeting, etc.)
    @app.context_processor
    def inject_header_data():
        now = datetime.datetime.now()
        # Format: "Tuesday, June 23"
        day_name = now.strftime('%A')
        month_name = now.strftime('%B')
        day_num = str(now.day)
        formatted_date = f"{day_name}, {month_name} {day_num}"
        
        # Greeting by time of day
        hour = now.hour
        if 5 <= hour < 12:
            greeting = "Good Morning"
        elif 12 <= hour < 17:
            greeting = "Good Afternoon"
        elif 17 <= hour < 21:
            greeting = "Good Evening"
        else:
            greeting = "Good Night"
            
        return {
            'current_date': formatted_date,
            'greeting': greeting
        }
        
    # Error Handlers
    @app.errorhandler(404)
    def page_not_found(e):
        return render_template('404.html'), 404
        
    @app.errorhandler(500)
    def internal_server_error(e):
        return render_template('500.html'), 500
        
    return app
