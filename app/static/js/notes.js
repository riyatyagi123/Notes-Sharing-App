/**
 * Quill Notes Client CRUD Operations
 * Handles notes editing modals, AJAX updates, autosaving, debounced searches, and trash purging.
 */

const NotesApp = {
    autosaveInterval: null,
    lastSavedHash: '',
    
    init: function() {
        this.bindEvents();
        this.startAutosaveLoop();
    },

    bindEvents: function() {
        // FAB Button
        const fab = document.getElementById('create-note-fab');
        if (fab) {
            fab.addEventListener('click', () => this.openCreateModal());
        }

        // Modal Close Button
        const closeBtn = document.getElementById('modal-close-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.closeModal());
        }

        // Modal Cancel Button
        const cancelBtn = document.getElementById('modal-cancel-btn');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => this.closeModal());
        }

        // Modal Form Submit
        const form = document.getElementById('note-form');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleSave();
            });
        }

        // Character Counter & Autosave triggers on input
        const titleInput = document.getElementById('modal-note-title');
        const contentInput = document.getElementById('modal-note-content');
        
        if (titleInput && contentInput) {
            const updateCounters = () => {
                const charCount = contentInput.value.length;
                const counterLabel = document.getElementById('char-counter');
                if (counterLabel) {
                    counterLabel.textContent = `${charCount} / 1000`;
                }
            };

            contentInput.addEventListener('input', updateCounters);
            titleInput.addEventListener('input', updateCounters);
        }

        // Search debouncing
        const searchInput = document.getElementById('global-search');
        if (searchInput) {
            const clearBtn = document.getElementById('search-clear-btn');
            
            // Show/hide clear button
            searchInput.addEventListener('input', (e) => {
                const val = e.target.value.trim();
                clearBtn.style.display = val.length > 0 ? 'flex' : 'none';
                this.debounceSearch(val);
            });

            clearBtn.addEventListener('click', () => {
                searchInput.value = '';
                clearBtn.style.display = 'none';
                this.debounceSearch('');
                searchInput.focus();
            });
        }
    },

    // Modal state controllers
    openCreateModal: function() {
        this.closeModal(); // Safe reset
        
        const modal = document.getElementById('note-modal');
        const titleLabel = document.getElementById('modal-title-label');
        const noteIdField = document.getElementById('modal-note-id');
        const titleField = document.getElementById('modal-note-title');
        const contentField = document.getElementById('modal-note-content');
        const counterLabel = document.getElementById('char-counter');

        if (!modal) return;

        // Reset fields
        noteIdField.value = '';
        titleLabel.textContent = 'New Note';
        titleField.value = '';
        contentField.value = '';
        counterLabel.textContent = '0 / 1000';
        
        // Hide autosave indicator
        document.getElementById('autosave-indicator').style.display = 'none';

        // Open modal
        modal.style.display = 'flex';
        titleField.focus();

        // Check if there is an autosaved draft for "new" note
        this.loadDraft('new');
        this.lastSavedHash = this.getFieldsHash();
    },

    openEditModal: function(noteId) {
        this.closeModal(); // Safe reset
        
        let note = window.notesCache ? window.notesCache[noteId] : null;
        if (!note) {
            const card = document.querySelector(`.note-card[data-id="${noteId}"]`);
            if (card && card.getAttribute('data-note')) {
                try {
                    note = JSON.parse(card.getAttribute('data-note'));
                    window.notesCache = window.notesCache || {};
                    window.notesCache[noteId] = note;
                } catch (e) {
                    console.error('Failed to parse note from data-note:', e);
                }
            }
        }

        if (!note) {
            App.showToast('Failed to load note data.', 'danger');
            return;
        }

        const modal = document.getElementById('note-modal');
        const titleLabel = document.getElementById('modal-title-label');
        const noteIdField = document.getElementById('modal-note-id');
        const titleField = document.getElementById('modal-note-title');
        const contentField = document.getElementById('modal-note-content');
        const counterLabel = document.getElementById('char-counter');

        if (!modal) return;

        noteIdField.value = noteId;
        titleLabel.textContent = 'Edit Note';
        titleField.value = note.title;
        contentField.value = note.content;
        counterLabel.textContent = `${note.content.length} / 1000`;
        
        document.getElementById('autosave-indicator').style.display = 'none';
        modal.style.display = 'flex';
        contentField.focus();

        // Check for local draft override
        this.loadDraft(noteId);
        this.lastSavedHash = this.getFieldsHash();
    },

    closeModal: function() {
        const modal = document.getElementById('note-modal');
        if (modal) {
            modal.style.display = 'none';
            // Clear current draft from memory if we close
            this.clearDraft();
        }
    },

    // Helpers to detect shifts for autosaving
    getFieldsHash: function() {
        const title = document.getElementById('modal-note-title').value;
        const content = document.getElementById('modal-note-content').value;
        return `${title}|||${content}`;
    },

    // AJAX operations
    handleSave: function() {
        const noteId = document.getElementById('modal-note-id').value;
        const title = document.getElementById('modal-note-title').value.trim();
        const content = document.getElementById('modal-note-content').value;

        if (!title) {
            App.showToast('Note title is required.', 'warning');
            return;
        }

        const url = noteId ? `/note/update/${noteId}` : '/note/create';
        const data = { title, content };

        fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': App.getCSRFToken()
            },
            body: JSON.stringify(data)
        })
        .then(response => response.json())
        .then(res => {
            if (res.success) {
                App.showToast(res.message, 'success');
                this.clearDraft(noteId || 'new');
                
                // Add/update to cache
                if (!window.notesCache) window.notesCache = {};
                window.notesCache[res.note.id] = res.note;
                
                this.closeModal();
                
                // Reload list or reload window to show updates smoothly
                setTimeout(() => {
                    window.location.reload();
                }, 800);
            } else {
                App.showToast(res.error || 'Failed to save note.', 'danger');
            }
        })
        .catch(err => {
            console.error(err);
            App.showToast('A server error occurred. Please try again.', 'danger');
        });
    },

    toggleFavorite: function(noteId, btn) {
        fetch(`/note/favorite/${noteId}`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': App.getCSRFToken()
            }
        })
        .then(response => response.json())
        .then(res => {
            if (res.success) {
                App.showToast(res.message, 'success');
                
                // Toggle active state locally
                btn.classList.toggle('active');
                
                // Update Cache
                if (window.notesCache && window.notesCache[noteId]) {
                    window.notesCache[noteId].is_favorite = res.note.is_favorite;
                }
                
                // If we are on favorites list page, remove card
                if (window.location.pathname.includes('/favorites') && !res.note.is_favorite) {
                    const card = document.querySelector(`.note-card[data-id="${noteId}"]`);
                    if (card) {
                        card.style.opacity = '0';
                        card.style.transform = 'scale(0.9)';
                        setTimeout(() => {
                            card.remove();
                            this.decrementCountBadge();
                            this.checkEmptyState();
                        }, 300);
                    }
                }
            } else {
                App.showToast('Failed to star note.', 'danger');
            }
        })
        .catch(err => {
            console.error(err);
            App.showToast('Network error occurred.', 'danger');
        });
    },

    toggleArchive: function(noteId, btn) {
        fetch(`/note/archive/${noteId}`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': App.getCSRFToken()
            }
        })
        .then(response => response.json())
        .then(res => {
            if (res.success) {
                App.showToast(res.message, 'success');
                
                // If on specific lists, cards should disappear when archived/unarchived
                const isNotesPage = window.location.pathname.includes('/notes');
                const isDashboard = window.location.pathname.includes('/dashboard');
                const isArchivedPage = window.location.pathname.includes('/archived');
                
                if ((isNotesPage || isDashboard) && res.note.is_archived) {
                    this.removeCardFromDOM(noteId);
                } else if (isArchivedPage && !res.note.is_archived) {
                    this.removeCardFromDOM(noteId);
                } else {
                    btn.classList.toggle('active');
                }
                
                if (window.notesCache && window.notesCache[noteId]) {
                    window.notesCache[noteId].is_archived = res.note.is_archived;
                }
            } else {
                App.showToast('Failed to archive note.', 'danger');
            }
        });
    },

    deleteNoteToTrash: function(noteId) {
        fetch(`/note/delete/${noteId}`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': App.getCSRFToken()
            }
        })
        .then(response => response.json())
        .then(res => {
            if (res.success) {
                App.showToast(res.message, 'success');
                this.removeCardFromDOM(noteId);
                
                if (window.notesCache && window.notesCache[noteId]) {
                    window.notesCache[noteId].is_deleted = true;
                }
            } else {
                App.showToast('Failed to delete note.', 'danger');
            }
        });
    },

    restoreNote: function(noteId) {
        fetch(`/note/restore/${noteId}`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': App.getCSRFToken()
            }
        })
        .then(response => response.json())
        .then(res => {
            if (res.success) {
                App.showToast(res.message, 'success');
                this.removeCardFromDOM(noteId);
            } else {
                App.showToast('Failed to restore note.', 'danger');
            }
        });
    },

    deleteNotePermanent: function(noteId) {
        if (!confirm('Are you sure you want to permanently delete this note? This action cannot be undone.')) {
            return;
        }

        fetch(`/note/delete/${noteId}`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': App.getCSRFToken()
            }
        })
        .then(response => response.json())
        .then(res => {
            if (res.success) {
                App.showToast(res.message, 'success');
                this.removeCardFromDOM(noteId);
            } else {
                App.showToast('Failed to delete note.', 'danger');
            }
        });
    },

    // Empty Trash confirmation actions
    emptyTrashConfirm: function() {
        const modal = document.getElementById('confirm-modal');
        if (modal) {
            modal.style.display = 'flex';
        }
    },

    closeConfirmModal: function() {
        const modal = document.getElementById('confirm-modal');
        if (modal) {
            modal.style.display = 'none';
        }
    },

    executeEmptyTrash: function() {
        this.closeConfirmModal();
        
        fetch('/trash/empty', {
            method: 'POST',
            headers: {
                'X-CSRFToken': App.getCSRFToken()
            }
        })
        .then(response => response.json())
        .then(res => {
            if (res.success) {
                App.showToast(res.message, 'success');
                setTimeout(() => {
                    window.location.reload();
                }, 800);
            } else {
                App.showToast(res.error || 'Failed to empty trash.', 'danger');
            }
        });
    },

    // DOM Utility modifiers
    removeCardFromDOM: function(noteId) {
        const card = document.querySelector(`.note-card[data-id="${noteId}"]`);
        if (card) {
            card.style.opacity = '0';
            card.style.transform = 'scale(0.9)';
            setTimeout(() => {
                card.remove();
                this.decrementCountBadge();
                this.checkEmptyState();
            }, 300);
        }
    },

    decrementCountBadge: function() {
        const badge = document.getElementById('notes-badge-count');
        if (badge) {
            const countMatch = badge.textContent.match(/\d+/);
            if (countMatch) {
                const currentCount = parseInt(countMatch[0]) - 1;
                const newCount = Math.max(0, currentCount);
                if (badge.textContent.includes('active')) {
                    badge.textContent = `${newCount} active notes`;
                } else {
                    badge.textContent = `${newCount} notes`;
                }
            }
        }
    },

    checkEmptyState: function() {
        const grid = document.querySelector('.notes-grid');
        if (grid && grid.children.length === 0) {
            // Grid is empty, render custom Empty state card
            const container = document.getElementById('notes-list-container');
            const path = window.location.pathname;
            
            let icon = 'file-text';
            let title = 'No notes yet';
            let subtitle = 'Tap the + button to capture your first thought.';

            if (path.includes('/favorites')) {
                icon = 'star';
                title = 'No favorites yet';
                subtitle = 'Star a note to find it here in a heartbeat.';
            } else if (path.includes('/archived')) {
                icon = 'archive';
                title = 'Nothing archived';
                subtitle = 'Archive a note to keep it out of sight.';
            } else if (path.includes('/trash')) {
                icon = 'trash-2';
                title = 'Trash is empty';
                subtitle = 'Deleted notes will gather here.';
                
                // Remove Empty Trash button
                const emptyBtn = document.getElementById('empty-trash-btn');
                if (emptyBtn) emptyBtn.remove();
            } else if (path.includes('/dashboard')) {
                title = 'Your dashboard is quiet';
                subtitle = 'Start writing — your latest notes will live here.';
            }

            container.innerHTML = `
                <div class="empty-state-card">
                    <div class="empty-state-icon">
                        <i data-lucide="${icon}"></i>
                    </div>
                    <h3 class="empty-state-title">${title}</h3>
                    <p class="empty-state-subtitle">${subtitle}</p>
                </div>
            `;
            
            if (typeof lucide !== 'undefined') {
                lucide.createIcons();
            }
        }
    },

    // Debounced live search
    searchTimer: null,
    debounceSearch: function(query) {
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => {
            this.executeSearch(query);
        }, 300);
    },

    executeSearch: function(query) {
        const searchInput = document.getElementById('global-search');
        const scope = searchInput ? searchInput.getAttribute('data-scope') : 'active';
        
        fetch(`/search?q=${encodeURIComponent(query)}&scope=${scope}`)
        .then(response => response.json())
        .then(res => {
            if (res.success) {
                this.renderSearchResults(res.notes, query);
            }
        })
        .catch(err => console.error('Search error:', err));
    },

    renderSearchResults: function(notes, query) {
        const container = document.getElementById('notes-list-container');
        if (!container) return;

        // Update counts
        const badge = document.getElementById('notes-badge-count');
        if (badge) {
            if (badge.textContent.includes('active')) {
                badge.textContent = `${notes.length} active notes`;
            } else {
                badge.textContent = `${notes.length} notes`;
            }
        }

        if (notes.length === 0) {
            // Show empty search results
            let msg = 'Try searching for something else.';
            if (query === '') {
                this.checkEmptyState();
                return;
            }
            container.innerHTML = `
                <div class="empty-state-card">
                    <div class="empty-state-icon">
                        <i data-lucide="search-code"></i>
                    </div>
                    <h3 class="empty-state-title">No matching notes</h3>
                    <p class="empty-state-subtitle">${msg}</p>
                </div>
            `;
            if (typeof lucide !== 'undefined') {
                lucide.createIcons();
            }
            return;
        }

        let html = '<div class="notes-grid">';
        const path = window.location.pathname;
        const isTrashPage = path.includes('/trash');
        
        notes.forEach(note => {
            // Cache search results
            if (!window.notesCache) window.notesCache = {};
            window.notesCache[note.id] = note;

            const title = note.title || 'Untitled Note';
            const preview = note.content ? note.content : '<span class="preview-empty">No content...</span>';
            const isFavActive = note.is_favorite ? 'active' : '';
            const isArchivedActive = note.is_archived ? 'active' : '';

            // Conditional buttons matching Jinja rendering
            let actionButtons = '';
            if (isTrashPage || note.is_deleted) {
                actionButtons = `
                    <button class="action-btn card-restore-btn" onclick="event.stopPropagation(); NotesApp.restoreNote(${note.id})" title="Restore Note">
                        <i data-lucide="rotate-ccw"></i>
                    </button>
                    <button class="action-btn card-delete-perm-btn" onclick="event.stopPropagation(); NotesApp.deleteNotePermanent(${note.id})" title="Delete Permanently">
                        <i data-lucide="trash-2"></i>
                    </button>
                `;
            } else {
                actionButtons = `
                    <button class="action-btn card-fav-btn ${isFavActive}" onclick="event.stopPropagation(); NotesApp.toggleFavorite(${note.id}, this)" title="Star Note">
                        <i data-lucide="star"></i>
                    </button>
                    <button class="action-btn card-archive-btn ${isArchivedActive}" onclick="event.stopPropagation(); NotesApp.toggleArchive(${note.id}, this)" title="Archive Note">
                        <i data-lucide="archive"></i>
                    </button>
                    <button class="action-btn card-delete-btn" onclick="event.stopPropagation(); NotesApp.deleteNoteToTrash(${note.id})" title="Move to Trash">
                        <i data-lucide="trash-2"></i>
                    </button>
                `;
            }

            html += `
                <div class="note-card ${note.is_favorite ? 'note-favorite' : ''}" data-id="${note.id}">
                    <div class="note-card-body" onclick="NotesApp.openEditModal(${note.id})">
                        <h3 class="note-card-title">${title}</h3>
                        <p class="note-card-preview">${preview}</p>
                    </div>
                    <div class="note-card-footer">
                        <span class="note-card-date">${note.formatted_date}</span>
                        <div class="note-card-actions">
                            ${actionButtons}
                        </div>
                    </div>
                </div>
            `;
        });

        html += '</div>';
        container.innerHTML = html;

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    },

    // AUTOSAVE DRAFT LOGIC
    startAutosaveLoop: function() {
        this.autosaveInterval = setInterval(() => {
            this.autosaveDraft();
        }, 5000); // Saves every 5 seconds
    },

    autosaveDraft: function() {
        const modal = document.getElementById('note-modal');
        if (!modal || modal.style.display === 'none') return;

        const currentHash = this.getFieldsHash();
        // If content is empty or unchanged since last save, skip autosaving
        if (currentHash === '|||' || currentHash === this.lastSavedHash) return;

        const noteId = document.getElementById('modal-note-id').value || 'new';
        const title = document.getElementById('modal-note-title').value;
        const content = document.getElementById('modal-note-content').value;

        localStorage.setItem(`quill_draft_${noteId}_title`, title);
        localStorage.setItem(`quill_draft_${noteId}_content`, content);
        
        // Show indicator briefly
        const indicator = document.getElementById('autosave-indicator');
        if (indicator) {
            indicator.style.display = 'inline-flex';
            setTimeout(() => {
                indicator.style.display = 'none';
            }, 2000);
        }
        
        this.lastSavedHash = currentHash;
    },

    loadDraft: function(noteId) {
        const titleDraft = localStorage.getItem(`quill_draft_${noteId}_title`);
        const contentDraft = localStorage.getItem(`quill_draft_${noteId}_content`);

        if (titleDraft !== null || contentDraft !== null) {
            const titleField = document.getElementById('modal-note-title');
            const contentField = document.getElementById('modal-note-content');
            
            titleField.value = titleDraft || '';
            contentField.value = contentDraft || '';
            
            // Recalculate character counts
            const counterLabel = document.getElementById('char-counter');
            if (counterLabel) {
                counterLabel.textContent = `${contentField.value.length} / 1000`;
            }

            App.showToast('Unsaved local changes restored!', 'info');
        }
    },

    clearDraft: function(noteId) {
        const id = noteId || document.getElementById('modal-note-id').value || 'new';
        localStorage.removeItem(`quill_draft_${id}_title`);
        localStorage.removeItem(`quill_draft_${id}_content`);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    NotesApp.init();
});
// Attach to global window object
window.NotesApp = NotesApp;
