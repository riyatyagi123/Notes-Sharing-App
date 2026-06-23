# Quill — Minimalist Note-Taking Web Application

Quill is a production-ready, clean, modern, and elegant note-taking application inspired by quiet workspace aesthetics. It is built on a robust Python Flask backend and a performant Vanilla JS/CSS frontend.

---

## Design Language
- **Primary Color:** Violet-purple theme accent (`#B784FF`)
- **Visual Feel:** Elegant soft-shadowed cards (`24px` radius), pill-shaped inputs, custom toggle controls, dynamic page greetings, and full dark-theme capabilities.

---

## Technical Stack
- **Backend:** Python 3.12, Flask, SQLAlchemy ORM, Flask-WTF (CSRF verification), Flask-Login (session management), Flask-Migrate (DB migrations), Flask-Limiter (request rate-throtting).
- **Frontend:** HTML5 semantic layouts, Vanilla CSS3 (no external layout engines), Jinja2 templating, and Vanilla ES6 JavaScript modules.
- **Image Processing:** Pillow (avatar centering, square crops, size minimization, and rotation sanitizations).
- **Deployment:** Docker, Docker Compose, Gunicorn (gthread configuration), and Nginx reverse proxy.

---

## Local Setup Instructions

1. **Install Dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

2. **Initialize Database and Seed Demo Data:**
   Run the seeding script to initialize the SQLite database and generate mock entries:
   ```bash
   python seed.py
   ```
   *This seeds a default test account:*
   - **Email:** `demo@quill.app`
   - **Password:** `password123`

3. **Start the Application:**
   ```bash
   python app.py
   ```
   Open your browser and navigate to `http://127.0.0.1:5000/`.

---

## Docker Deployment (Production)

To deploy the production-ready package with a multi-container stack featuring Flask (WSGI via Gunicorn) and PostgreSQL:

1. **Build and Run Containers:**
   ```bash
   docker-compose up --build
   ```

2. **Seeding in Docker:**
   Execute database seeding directly inside the container:
   ```bash
   docker-compose exec web python seed.py
   ```

---

## Application Keyboard Shortcuts
When inside the note editor modal:
- `Ctrl + N`: Create and open a new note modal from anywhere in the application.
- `Ctrl + S`: Trigger a note save while inside the modal.
- `Esc`: Close the modal or any active overlay immediately.

---

## Key Features
- **Autosave Drafts:** Automatically backups active card forms to `localStorage` every 5 seconds to prevent data losses on refresh/disconnects.
- **Debounced Search:** Live filter notes instantly by title or content as you type, without reloading the page.
- **Profile Customizations:** Adjust usernames, change security passwords, crop profile images, or permanently delete the account.

---

## Pair Programming Contribution

This project demonstrates collaborative development practices through pair programming and shared contributions.

Recent improvements include:
- Enhanced documentation for local setup and deployment.
- Improved project structure for maintainability.
- Added notes regarding production-ready Docker deployment.
- Updated feature descriptions and keyboard shortcuts.

Contributors are encouraged to suggest new features, report issues, and participate in code reviews to continuously improve Quill.

Build By:
- Riya Tyagi
