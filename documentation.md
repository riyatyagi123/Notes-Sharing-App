# Quill Application Documentation

Quill is a production-ready, minimalist note-taking application designed with a focus on modern aesthetic visual appeal, security, and smooth user interactions. This document serves as the complete technical specification and developer guide for the platform.

---

## 1. Directory Structure

The repository is organized logically into separate modules for the backend (Flask blueprints, SQLAlchemy models) and frontend (styles, scripts, and Jinja2 components):

```
quill/
├── app/
│   ├── models/
│   │   ├── __init__.py
│   │   ├── user.py          # User schema & password hashing
│   │   └── note.py          # Note schema & dict serialization
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── auth.py          # Registration, login, and logout blueprints
│   │   ├── notes.py         # REST API for CRUD, search, states (Trash, Archive, Star)
│   │   └── dashboard.py     # Main views, aggregates, settings, avatar uploading
│   ├── static/
│   │   ├── css/
│   │   │   ├── style.css    # Global stylesheets & design tokens
│   │   │   └── responsive.css # Breakpoint media queries
│   │   ├── images/
│   │   │   └── books_bg.jpg # Split-screen auth background image
│   │   └── js/
│   │       ├── theme.js     # Light/Dark instant theme switcher
│   │       ├── main.js      # Global keyboard shortcuts, toast manager
│   │       └── notes.js     # Modal managers, AJAX saving, search, autosave loops
│   ├── templates/
│   │   ├── base.html        # Shared head, navigation structure, unauthenticated layouts
│   │   ├── login.html       # Sign-in form template
│   │   ├── register.html    # Registration form template
│   │   ├── dashboard.html   # Main index displaying recent notes & statistics
│   │   ├── all_notes.html   # Paginated grid of all active notes
│   │   ├── favorites.html   # Paginated grid of starred notes
│   │   ├── archived.html    # Paginated grid of archived notes
│   │   ├── trash.html       # Paginated grid of deleted notes
│   │   └── components/
│   │       ├── sidebar.html # Collapsible left navigation bar
│   │       ├── navbar.html  # Dynamic user greeting, search bar, profile quick-links
│   │       ├── note_card.html # Individual note card component
│   │       └── note_modal.html # Floating note editor & creator modal
│   ├── __init__.py          # Flask factory configuration, rate limiting, error handlers
│   └── extensions.py        # Shared instance declarations (SQLAlchemy, LoginManager, etc.)
├── instance/
│   └── quill.db             # SQLite development database
├── config.py                # Environment configuration settings
├── app.py                   # Development entrypoint
├── seed.py                  # Database seeder with Generative AI notes
├── requirements.txt         # Package dependencies
├── Dockerfile               # Container build configuration
├── docker-compose.yml       # Production services composition (Flask, Postgres, Nginx)
├── nginx.conf               # Reverse proxy & static caching configurations
└── gunicorn.conf.py         # WSGI Gthread concurrency config
```

---

## 2. Database Schema Details

The database is built on SQLAlchemy with two primary models:

### 2.1 User Model (`app/models/user.py`)
Stores user accounts and manages session checks through `Flask-Login`'s `UserMixin`.
- `id`: Integer, Primary Key.
- `name`: String(100), Nullable=False. Full name displayed in greetings and sidebar.
- `email`: String(120), Unique=True, Nullable=False. Primary key for login.
- `password_hash`: String(256), Nullable=False. Hashed using `werkzeug.security.generate_password_hash`.
- `avatar_filename`: String(255), Nullable=True. Holds the name of the cropped avatar image.
- `created_at`: DateTime, defaults to UTC now.

### 2.2 Note Model (`app/models/note.py`)
Tracks notes and their organizational flags.
- `id`: Integer, Primary Key.
- `title`: String(150), Nullable=True. Defaults to "Untitled Note".
- `content`: Text, Nullable=True. Contains the body.
- `is_favorite`: Boolean, defaults to False.
- `is_archived`: Boolean, defaults to False.
- `is_deleted`: Boolean, defaults to False. Used for the soft-delete Trash system.
- `created_at`: DateTime, defaults to UTC now.
- `updated_at`: DateTime, defaults to UTC now.
- `user_id`: Integer, Foreign Key pointing to `user.id`.
- `to_dict()`: Helper method serializing the model parameters into standard JSON dictionary output:
  ```python
  {
      'id': self.id,
      'title': self.title,
      'content': self.content,
      'is_favorite': self.is_favorite,
      'is_archived': self.is_archived,
      'is_deleted': self.is_deleted,
      'formatted_date': self.updated_at.strftime('%b %d, %Y')
  }
  ```

---

## 3. Core Architectural Implementations

### 3.1 Note Click-to-Edit Logic & DOM Fallback
To optimize performance, when a note card is clicked, JavaScript needs to open the edit modal instantly with the correct text.
- **Problem:** If a user loads the dashboard and clicks a note card without conducting a search first, the Javascript client cache (`window.notesCache`) is empty. This previously triggered a "Failed to load note data" error toast.
- **Solution:** 
  - The `note_card.html` template embeds a serialized version of the note directly in the DOM using:
    ```html
    <div class="note-card" data-id="{{ note.id }}" data-note="{{ note.to_dict() | tojson | forceescape }}">
    ```
  - When `NotesApp.openEditModal(noteId)` is clicked, it first queries the client cache. If the cache is empty, it queries the card's `data-note` attribute, parses it from JSON, registers it in the cache, and displays the content instantly in the editor.

### 3.2 Split-Screen Authentication Design
The registration and login pages implement a premium split layout on larger viewports (min-width: `992px`):
- **Left Side:** Displays the clean glassmorphic authentication form card.
- **Right Side:** Displays a cover background illustration of a stack of books with ladders.
- **Blending Overlay:** Uses a linear gradient fading dynamically into the theme background (`#F7F4F3` in light mode, `#111827` in dark mode) so the illustration blends seamlessly.
- **Quote Card:** Displays Cicero's *"A room without books is like a body without a soul"* with dynamic scale-up animation.

### 3.3 Autosave Draft Loop
To prevent data loss:
- The modal editor triggers a background loop every 5 seconds.
- It compares the current title and content hash to the previous save hash. If there are changes, it automatically saves them to the browser's `localStorage` as a draft (keyed as `quill_draft_[noteId]_title` or `quill_draft_new_title`).
- Upon reopening the modal for that note (or starting a new note), if a local draft exists, it notifies the user with a toast, restores the text, and displays the "Saved" icon.
- Drafts are cleared immediately upon submitting the form to the backend.

### 3.4 Image Processing & Avatar Cropping
When uploading an avatar under settings:
- Flask routes verify the file type and secure the name.
- It uses the **Pillow** library to:
  1. Determine the square bounding box of the image (retaining the center).
  2. Crop the image to a perfect 1:1 aspect ratio.
  3. Resize the crop to a standardized `200x200` pixels to minimize disk space and speed up client load times.

---

## 4. REST API Endpoint Registry

All backend interactions are performed asynchronously (AJAX) through these endpoints:

| Endpoint | Method | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `/note/create` | `POST` | Creates a new note. Expects JSON `{title, content}`. | Yes |
| `/note/update/<id>` | `POST` | Updates an existing note. Expects JSON `{title, content}`. | Yes |
| `/note/favorite/<id>` | `POST` | Toggles the star/favorite status. | Yes |
| `/note/archive/<id>` | `POST` | Toggles the archived status. | Yes |
| `/note/delete/<id>` | `POST` | Soft-deletes a note to Trash. If already in Trash, deletes permanently. | Yes |
| `/note/restore/<id>` | `POST` | Restores a note from Trash back to active notes. | Yes |
| `/trash/empty` | `POST` | Permanently deletes all notes currently marked as `is_deleted`. | Yes |
| `/search` | `GET` | Live debounced search. Parameters: `q` (query text), `scope` (`active`/`favorites`/`archived`/`trash`). | Yes |

---

## 5. Keyboard Shortcuts

Quill includes global keyboard listeners (managed by `main.js`) to speed up workflow:
- **`Ctrl + N`**: Create a new note. Opens the creation modal immediately from any dashboard view.
- **`Ctrl + S`**: Save note. If the editor modal is open and active, saves the note immediately.
- **`Esc`**: Close modal. Instantly closes the active modal or confirmation card.

---

## 6. Production Deployment Architecture

For deployment, Quill is configured to run inside a multi-container Docker cluster:

1. **Nginx Container:**
   - Listens on port `80` (or `443` for SSL).
   - Serves static assets directly (from `/app/static/`) with caching headers to offload Flask processing.
   - Proxies dynamic paths directly to the WSGI application container.
2. **Web (Flask) Container:**
   - Built on a Python alpine image.
   - Runs Gunicorn (concurrency configured via `gunicorn.conf.py` using standard gthread workers).
3. **Database Container:**
   - Runs PostgreSQL for persistent production data storage.
