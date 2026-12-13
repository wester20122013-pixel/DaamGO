// номер WhatsApp кофейни
const PHONE = "996222644404";

const catalog = document.querySelector(".menu-catalog");
const search = document.querySelector("#search");
const cart = document.querySelector(".cart");
const shade = document.querySelector(".shade");
const form = document.querySelector(".form");

// корзина: ключ "id|размер|мясо" -> название, цена, количество
let basket = {};
let category = "all";

const money = (number) => number.toLocaleString("ru-RU") + " с";
const findCard = (id) => document.querySelector(`.card[data-id="${id}"]`);

/* ---------- поиск и фильтр ---------- */
const normalize = (text) => text.trim().toLowerCase().replace(/ё/g, "е");

function filterMenu() {
    const query = normalize(search.value);
    catalog.querySelectorAll(".card").forEach((card) => {
        card.hidden = !normalize(card.querySelector(".card-title").textContent).includes(query);
    });
    catalog.querySelectorAll(".menu-group").forEach((group) => {
        group.hidden = !group.querySelector(".card:not([hidden])");
    });
    catalog.querySelectorAll(".menu-category").forEach((block) => {
        const wrongCategory = category !== "all" && block.dataset.category !== category;
        block.hidden = wrongCategory || !block.querySelector(".menu-group:not([hidden])");
    });
    document.querySelector(".menu-empty").hidden = Boolean(catalog.querySelector(".menu-category:not([hidden])"));
}

function setCategory(name) {
    category = name;
    document.querySelectorAll(".chip").forEach((chip) => {
        chip.setAttribute("aria-pressed", chip.dataset.filter === name);
    });
    filterMenu();
}

function showResults() {
    if (document.querySelector(".third .section-title").getBoundingClientRect().bottom < 0) {
        catalog.scrollIntoView();
    }
}

if (search) search.addEventListener("input", () => {
    if (search.value) {
        setCategory("all");
    } else {
        filterMenu();
    }
    showResults();
});

/* ---------- корзина ---------- */
const CART_KEY = "daamgo-cart-pages";
const HOURS = 60 * 60 * 1000;

const getItems = () => Object.entries(basket).map(([key, item]) => ({ key, ...item }));
const getTotal = () => getItems().reduce((sum, item) => sum + item.price * item.count, 0);

// цена берётся из карточки, если она есть на этой странице
function cardPrice(key) {
    const [id, size] = key.split("|");
    const card = findCard(id);
    if (!card) return null;
    if (!size) return Number(card.dataset.price);
    const option = [...card.querySelectorAll('[data-type="size"] .card-option')]
        .find((button) => button.textContent === size);
    return option ? Number(option.dataset.price) : null;
}

function renderCart() {
    const items = getItems();
    document.querySelector(".cart-count").textContent = items.reduce((sum, item) => sum + item.count, 0);
    document.querySelector(".cart-sum").textContent = money(getTotal());
    document.querySelector(".cart-total-price").textContent = money(getTotal());
    document.querySelector(".checkout").hidden = !items.length;
    document.querySelector(".cart-lines").innerHTML = items.length
        ? items.map((item) => `
            <div class="cart-line" data-key="${item.key}">
                <div>
                    <b>${item.name}</b>
                    <small>${item.detail ? item.detail + " · " : ""}${money(item.price)}</small>
                </div>
                <span class="card-price">${money(item.price * item.count)}</span>
                <div>
                    <div class="qty">
                        <button type="button" class="qty-btn" data-change="-1" aria-label="Меньше">−</button>
                        <span class="qty-num">${item.count}</span>
                        <button type="button" class="qty-btn" data-change="1" aria-label="Больше">+</button>
                    </div>
                </div>
                <button type="button" class="cart-delete">Удалить</button>
            </div>`).join("")
        : `<p class="empty">Корзина пуста. Добавьте что-нибудь из меню.</p>`;
    try {
        localStorage.setItem(CART_KEY, JSON.stringify({ time: Date.now(), basket }));
    } catch (error) {
        // браузер запретил сохранение: корзина работает без него
    }
}

function loadCart() {
    try {
        const saved = JSON.parse(localStorage.getItem(CART_KEY) || "null");
        // корзина старше 12 часов очищается, чтобы не остались старые цены
        if (!saved || Date.now() - saved.time > 12 * HOURS) return;
        basket = saved.basket;
        Object.keys(basket).forEach((key) => {
            const price = cardPrice(key);
            if (price) basket[key].price = price;
        });
    } catch (error) {
        basket = {};
    }
}

function addToCart(card, button) {
    const pressed = (type) => {
        const option = card.querySelector(`[data-type="${type}"] [aria-pressed="true"]`);
        return option ? option.textContent : "";
    };
    const key = [card.dataset.id, pressed("size"), pressed("meat")].join("|");
    const number = card.querySelector(".qty-num");
    const count = (basket[key] ? basket[key].count : 0) + Number(number.textContent);
    basket[key] = {
        name: card.querySelector(".card-title").textContent,
        detail: [pressed("size"), pressed("meat")].filter(Boolean).join(", "),
        price: cardPrice(key),
        count: Math.min(99, count)
    };
    number.textContent = 1;
    renderCart();

    button.textContent = "Добавлено ✓";
    setTimeout(() => button.textContent = "В корзину", 1200);
    document.querySelectorAll(".cart-button").forEach((cartButton) => {
        cartButton.classList.remove("bump");
        void cartButton.offsetWidth;
        cartButton.classList.add("bump");
    });
}

function showStep(step) {
    document.querySelector(".checkout-start").hidden = step !== "cart";
    form.hidden = step !== "form";
    document.querySelector(".done").hidden = step !== "done";
}

function toggleCart(open) {
    cart.hidden = !open;
    shade.hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
    if (open) {
        showStep("cart");
        document.querySelector(".cart-close").focus();
    }
}

function copyText(text, button, box) {
    const oldText = button.textContent;
    const say = (message) => {
        button.textContent = message;
        setTimeout(() => button.textContent = oldText, 2000);
    };
    const fail = () => {
        if (box) getSelection().selectAllChildren(box);
        say("Выделите и скопируйте вручную");
    };
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => say("Скопировано"), fail);
    } else {
        fail();
    }
}

/* ---------- все нажатия ---------- */
document.addEventListener("click", (event) => {
    if (event.target === shade) {
        toggleCart(false);
        return;
    }

    const button = event.target.closest("button");
    if (!button) return;
    const card = button.closest(".card");
    const line = button.closest(".cart-line");

    if (button.matches(".chip")) {
        setCategory(button.dataset.filter);
        showResults();
    } else if (card && button.matches(".card-option")) {
        button.parentElement.querySelectorAll(".card-option").forEach((option) => {
            option.setAttribute("aria-pressed", option === button);
        });
        if (button.dataset.price) {
            card.querySelector(".card-price").textContent = money(Number(button.dataset.price));
        }
    } else if (card && button.dataset.step) {
        const number = card.querySelector(".qty-num");
        number.textContent = Math.max(1, Math.min(99, Number(number.textContent) + Number(button.dataset.step)));
    } else if (button.matches(".card-btn")) {
        addToCart(card, button);
    } else if (button.dataset.change) {
        const key = line.dataset.key;
        basket[key].count = Math.min(99, basket[key].count + Number(button.dataset.change));
        if (basket[key].count < 1) delete basket[key];
        renderCart();
        showStep("cart");
    } else if (button.matches(".cart-delete")) {
        delete basket[line.dataset.key];
        renderCart();
        showStep("cart");
    } else if (button.matches(".cart-open")) {
        toggleCart(true);
    } else if (button.matches(".cart-close")) {
        toggleCart(false);
    } else if (button.matches(".first-order")) {
        if (Object.keys(basket).length) {
            toggleCart(true);
        } else {
            location.href = "./menu.html";
        }
    } else if (button.matches(".copy-address")) {
        copyText(button.dataset.copy, button);
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") toggleCart(false);
});

/* ---------- оформление заказа ---------- */
// геолокация клиента: запрашиваем при открытии формы, браузер сам спросит разрешение
let place = null;

function askLocation() {
    const status = document.querySelector(".geo-status");
    const retry = document.querySelector(".geo-retry");
    const say = (text, canRetry) => {
        status.textContent = text;
        status.hidden = !text;
        retry.hidden = !canRetry;
    };
    place = null;
    if (!navigator.geolocation) {
        say("Браузер не поддерживает геолокацию: заказ уйдёт без неё. Напишите адрес в комментарии.", false);
        return;
    }
    say("📍 Определяем ваше местоположение…", false);
    navigator.geolocation.getCurrentPosition((position) => {
        place = {
            lat: position.coords.latitude,
            lon: position.coords.longitude,
            accuracy: Math.round(position.coords.accuracy)
        };
        say("📍 Геолокация определена, она будет отправлена вместе с заказом.", false);
    }, (error) => {
        const reason = error.code === 1
            ? "Доступ к геолокации запрещён. Разрешите его в настройках браузера или напишите адрес в комментарии."
            : "Не удалось определить местоположение. Попробуйте ещё раз или напишите адрес в комментарии.";
        say("📍 " + reason, true);
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}

document.querySelector(".geo-retry").addEventListener("click", askLocation);

document.querySelector(".checkout-start").addEventListener("click", () => {
    showStep("form");
    askLocation();
    document.querySelector("#name").focus();
});

function makeMessage(name, phone, note) {
    const lines = getItems().map((item, index) => {
        const detail = item.detail ? ` (${item.detail})` : "";
        return `${index + 1}. ${item.name}${detail}: ${item.count} × ${money(item.price)} = ${money(item.price * item.count)}`;
    });
    const message = [
        "Здравствуйте! Заказ с сайта ДаамGO:",
        "",
        ...lines,
        "",
        `Итого: ${money(getTotal())}`,
        `Имя: ${name}`,
        `Телефон: ${phone}`
    ];
    if (place) {
        message.push(`Геолокация: https://www.google.com/maps?q=${place.lat.toFixed(6)},${place.lon.toFixed(6)} (точность ~${place.accuracy} м)`);
    }
    if (note) message.push(`Комментарий: ${note}`);
    return message.join("\n");
}

form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = document.querySelector("#name").value.trim();
    const phone = document.querySelector("#phone").value.trim();
    const note = document.querySelector("#note").value.trim();

    let error = "";
    if (!name) {
        error = "Напишите ваше имя.";
    } else if (phone.replace(/\D/g, "").length < 9) {
        error = "Проверьте номер телефона: нужно не меньше 9 цифр.";
    }
    const errorText = document.querySelector(".form-error");
    errorText.textContent = error;
    errorText.hidden = !error;
    if (error) return;

    const message = makeMessage(name, phone, note);
    const link = document.querySelector(".done-link");
    link.href = `https://wa.me/${PHONE}?text=${encodeURIComponent(message)}`;
    document.querySelector(".done-message").textContent = message;
    showStep("done");
    link.click();
});

document.querySelector(".done-copy").addEventListener("click", (event) => {
    const box = document.querySelector(".done-message");
    copyText(box.textContent, event.target, box);
});

document.querySelector(".done-clear").addEventListener("click", () => {
    basket = {};
    renderCart();
    form.reset();
    toggleCart(false);
});

loadCart();
renderCart();
// корзина обновляется при возврате на страницу кнопкой «Назад»
window.addEventListener("pageshow", () => {
    loadCart();
    renderCart();
});
