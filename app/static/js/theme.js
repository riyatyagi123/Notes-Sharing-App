/**
 * Quill Notes Theme Manager
 * Sets and persists Dark/Light theme mode.
 */

const ThemeManager = {
    init: function() {
        const themeToggle = document.getElementById('theme-toggle');
        if (!themeToggle) return;

        // Sync switch check-state with active theme
        const isDark = document.documentElement.classList.contains('dark-theme');
        themeToggle.checked = isDark;
        this.updateThemeUI(isDark);

        // Bind switch event listener
        themeToggle.addEventListener('change', (e) => {
            const shouldBeDark = e.target.checked;
            this.setTheme(shouldBeDark);
        });
    },

    setTheme: function(isDark) {
        if (isDark) {
            document.documentElement.classList.add('dark-theme');
            localStorage.setItem('theme', 'dark');
        } else {
            document.documentElement.classList.remove('dark-theme');
            localStorage.setItem('theme', 'light');
        }
        this.updateThemeUI(isDark);
    },

    updateThemeUI: function(isDark) {
        const themeText = document.getElementById('theme-text');
        const themeIcon = document.getElementById('theme-icon');

        if (themeText) {
            themeText.textContent = isDark ? 'Dark mode' : 'Light mode';
        }

        if (themeIcon && typeof lucide !== 'undefined') {
            // Update Lucide icon
            themeIcon.setAttribute('data-lucide', isDark ? 'moon' : 'sun');
            lucide.createIcons({
                attrs: {
                    id: 'theme-icon'
                }
            });
        }
    }
};

// Initialize theme management as soon as DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    ThemeManager.init();
});
