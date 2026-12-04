/* NOVA DIGITAL - Automatic Seasonal Theme */

(function () {
    const isChristmas = new Date().getMonth() === 11;

    document.documentElement.classList.toggle(
        "nova-christmas",
        isChristmas
    );

    const theme = document.createElement("link");

    theme.rel = "stylesheet";
    theme.id = "novaSeasonTheme";

    theme.href = isChristmas
        ? "nova-background.css?v=131"
        : "nova-ambient.css";

    document.head.appendChild(theme);
})();
