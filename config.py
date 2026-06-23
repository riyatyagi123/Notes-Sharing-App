import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', 'quill-secret-key-change-in-prod-123!')
    
    # Database
    DATABASE_URL = os.environ.get('DATABASE_URL')
    if DATABASE_URL:
        # Standardize postgres:// to postgresql:// if needed for SQLAlchemy 1.4+
        if DATABASE_URL.startswith('postgres://'):
            DATABASE_URL = DATABASE_URL.replace('postgres://', 'postgresql://', 1)
        SQLALCHEMY_DATABASE_URI = DATABASE_URL
    else:
        # Default SQLite database path inside the instance folder
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{BASE_DIR / 'instance' / 'database.db'}"
        
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Avatar upload configuration
    UPLOAD_FOLDER = os.path.join(BASE_DIR, 'app', 'static', 'images', 'avatars')
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'svg'}
    MAX_CONTENT_LENGTH = 2 * 1024 * 1024  # 2MB limits
    
    # Session handling
    REMEMBER_COOKIE_DURATION = 3600 * 24 * 30  # 30 days
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'
