/**
 * Quill Notes Global Interactions
 * Handles sidebar drawer toggles, toast notifications, keyboard shortcuts, and CSRF settings.
 */

const App = {
    init: function() {
        this.initMobileSidebar();
        this.initKeyboardShortcuts();
        this.initAutodismissToasts();
    },

    // CSRF Utility
    getCSRFToken: function() {
        const meta = document.querySelector('meta[name="csrf-token"]');
        return meta ? meta.getAttribute('content') : '';
    },

    // Mobile Sidebar Drawer
    initMobileSidebar: function() {
        const sidebar = document.getElementById('sidebar');
        const hamburgerBtn = document.getElementById('hamburger-btn');
        const closeBtn = document.getElementById('sidebar-close-btn');

        if (hamburgerBtn && sidebar) {
            hamburgerBtn.addEventListener('click', () => {
                sidebar.classList.add('active');
            });
        }

        if (closeBtn && sidebar) {
            closeBtn.addEventListener('click', () => {
                sidebar.classList.remove('active');
            });
        }

        // Close sidebar on clicking outside it on mobile
        document.addEventListener('click', (e) => {
            if (sidebar && sidebar.classList.contains('active') && hamburgerBtn && closeBtn) {
                if (!sidebar.contains(e.target) && !hamburgerBtn.contains(e.target)) {
                    sidebar.classList.remove('active');
                }
            }
        });
    },

    // Global Key Bindings
    initKeyboardShortcuts: function() {
        document.addEventListener('keydown', (e) => {
            // CTRL + N (Create Note)
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
                e.preventDefault();
                // Check if notes app exists and has open method
                if (typeof NotesApp !== 'undefined' && typeof NotesApp.openCreateModal === 'function') {
                    NotesApp.openCreateModal();
                }
            }

            // ESC (Close Modals)
            if (e.key === 'Escape') {
                if (typeof NotesApp !== 'undefined') {
                    NotesApp.closeModal();
                    NotesApp.closeConfirmModal();
                }
            }

            // CTRL + S (Save Note in Modal)
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                const modal = document.getElementById('note-modal');
                if (modal && modal.style.display !== 'none') {
                    e.preventDefault();
                    if (typeof NotesApp !== 'undefined' && typeof NotesApp.handleSave === 'function') {
                        NotesApp.handleSave();
                    }
                }
            }
        });
    },

    // Toast Notifications Trigger
    showToast: function(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast-alert ${type}`;
        
        let iconName = 'info';
        if (type === 'success') iconName = 'check-circle';
        if (type === 'danger') iconName = 'alert-circle';
        if (type === 'warning') iconName = 'alert-triangle';

        toast.innerHTML = `
            <i data-lucide="${iconName}" class="toast-icon"></i>
            <span class="toast-message">${message}</span>
        `;
        
        container.appendChild(toast);
        
        if (typeof lucide !== 'undefined') {
            lucide.createIcons({
                attrs: {
                    class: 'toast-icon'
                }
            });
        }

        // Auto remove from DOM after animation completes (3 seconds total: 2.7s stay + 0.3s fadeout)
        setTimeout(() => {
            toast.remove();
        }, 3000);
    },

    // Auto-dismiss backend flash messages already loaded in DOM
    initAutodismissToasts: function() {
        const existingToasts = document.querySelectorAll('.toast-alert');
        existingToasts.forEach(toast => {
            setTimeout(() => {
                toast.remove();
            }, 3000);
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
