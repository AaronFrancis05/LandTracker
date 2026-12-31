// The page behind a link that somebody sent. The token after "#" never leaves the phone: it is only handed to the app.
(() => {
    const box = document.getElementById("open");
    const go = document.getElementById("go");
    const page = location.pathname.replace(/\/+$/, "").slice(1);
    const title = box.querySelector("h1");
    const token = /^#([\w-]{16,100})$/.exec(location.hash)?.[1];
    if (["visit", "agree", "r", "land"].includes(page)) title.textContent = box.dataset[page];
    if (token && box.dataset[page]) {
        go.href = `ttaka://${page}#${token}`;
        go.hidden = false;
    } else {
        box.querySelector(".lead").textContent = box.dataset.broken;
        box.classList.add("broken");
    }
})();
