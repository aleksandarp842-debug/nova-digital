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


/* NOVA DIGITAL - Automatic Reviews System */

(function () {

    async function initializeReviews() {

        const games = [
            "cyberpunk-2077",
            "red-dead-redemption-2",
            "elden-ring",
            "hades",
            "hollow-knight"
        ];

        const slug = window.location.pathname
            .split("/")
            .pop()
            .replace(/\.html$/, "");

        if (!games.includes(slug)) return;

        if (document.querySelector("[data-nova-reviews]")) {
            return;
        }

        const main = document.querySelector("main");

        if (!main) return;

        const css = document.createElement("link");

        css.rel = "stylesheet";
        css.href = "nova-reviews.css";

        document.head.appendChild(css);

        const section = document.createElement("section");

        section.className = "nova-reviews";
        section.dataset.novaReviews = slug;
        section.style.display = "none";

        main.appendChild(section);

        function loadScript(src) {

            return new Promise((resolve, reject) => {

                const script = document.createElement("script");

                script.src = src;
                script.onload = resolve;
                script.onerror = reject;

                document.body.appendChild(script);

            });
        }

        try {

            if (!window.supabase) {

                await loadScript(
                    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.102.0"
                );

            }

            await loadScript(
                "nova-reviews.js?v=204"
            );

        } catch (error) {

            console.error(
                "NOVA DIGITAL Reviews:",
                error
            );

            section.style.display = "";

            section.textContent =
                document.documentElement.lang === "en"
                    ? "Reviews are unavailable."
                    : "Отзивите са временно недостъпни.";

        }

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeReviews
        );

    } else {

        initializeReviews();

    }

})();
