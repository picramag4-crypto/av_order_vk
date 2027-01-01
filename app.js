const API_BASE_URL = "https://functions.yandexcloud.net/d4ekfa4modin57bsr2sk";

let menu = [];
let cart = [];
let selectedCategory = "";
let modalItem = null;
let modalOptionIndex = 0;

const rub = n => n.toLocaleString("ru-RU") + " ₽";

function lunchDiscountActive() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Moscow",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    month: "numeric",
    day: "numeric",
    year: "numeric",
    hour12: false
  }).formatToParts(new Date());

  const hour = Number(
    parts.find(x => x.type === "hour").value
  );

  const weekday =
    parts.find(x => x.type === "weekday").value;

  const year = Number(
    parts.find(x => x.type === "year").value
  );

  const month = Number(
    parts.find(x => x.type === "month").value
  );

  const day = Number(
    parts.find(x => x.type === "day").value
  );

  // Временно отключаем скидку со 2 по 10 января 2027 года
  if (year === 2027 && month === 1 && day >= 2 && day <= 10) {
    return false;
  }

  const weekend =
    weekday === "Sat" || weekday === "Sun";

  return !weekend && hour >= 12 && hour < 16;
}
function updatePromoTimer() {
  const timer = document.getElementById("promoTimer");
  const promo = document.getElementById("lunchPromo");

  if (!timer || !promo) return;

  if (!lunchDiscountActive()) {
    promo.classList.add("hidden");
    return;
  }

  const now = new Date();
  const moscowParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(now);

  const values = {};
  moscowParts.forEach(part => {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  });

  const nowMoscow = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second)
  );

  const endMoscow = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    16,
    0,
    0
  );

  let diff = Math.max(0, endMoscow - nowMoscow);

  const hours = Math.floor(diff / 3600000);
  diff %= 3600000;

  const minutes = Math.floor(diff / 60000);
  diff %= 60000;

  const seconds = Math.floor(diff / 1000);

  timer.textContent =
    "До конца акции: " +
    String(hours).padStart(2, "0") +
    ":" +
    String(minutes).padStart(2, "0") +
    ":" +
    String(seconds).padStart(2, "0");
}

function getMaxRedeem() {
  return 0;
}

function getRedeemAmount() {
  return 0;
}

async function boot() {
  try {
    menu = await fetch("menu.json").then(r => r.json());

    if (!Array.isArray(menu)) {
      throw new Error("menu.json не содержит массив товаров");
    }

    selectedCategory = menu[0]?.category || "";

    renderCategories();
    renderMenu();
    bind();
    bindLoyaltyRules();

    const promo = document.getElementById("lunchPromo");
    if (promo) {
      promo.classList.toggle("hidden", !lunchDiscountActive());
    }

    const loyaltyCard = document.getElementById("loyaltyCard");
    if (loyaltyCard) {
      loyaltyCard.classList.add("hidden");
    }

    const loyaltyRedeemCard = document.getElementById("loyaltyRedeemCard");
    if (loyaltyRedeemCard) {
      loyaltyRedeemCard.classList.add("hidden");
    }

    updatePromoTimer();
    setInterval(updatePromoTimer, 1000);
  } catch (error) {
    console.error("Ошибка загрузки магазина:", error);
  }
}

function categories() {
  return [...new Set(menu.map(x => x.category).filter(Boolean))];
}

function renderCategories() {
  const box = document.getElementById("categories");
  if (!box) return;

  box.innerHTML = "";

  categories().forEach(c => {
    const b = document.createElement("button");
    b.textContent = c;
    b.className = c === selectedCategory ? "active" : "";

    b.onclick = () => {
      selectedCategory = c;
      renderCategories();
      renderMenu();

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    };

    box.appendChild(b);
  });
}

function renderMenu() {
  const box = document.getElementById("menu");
  if (!box) return;

  box.innerHTML = "";

  const items = menu.filter(x => x.category === selectedCategory);

  items.forEach(item => {
    const card = document.createElement("article");
    card.className = "card";

    const originalPrice = item.options
      ? Math.min(...item.options.map(o => o.price))
      : item.price;

    let priceHtml;

    if (lunchDiscountActive()) {
      const newPrice = Math.round(originalPrice * 0.8);

      priceHtml =
        '<span class="old-price">' +
        (item.options ? "от " : "") +
        rub(originalPrice) +
        '</span> ' +
        '<span class="promo-price">' +
        (item.options ? "от " : "") +
        rub(newPrice) +
        "</span>";
    } else {
      priceHtml = (item.options ? "от " : "") + rub(originalPrice);
    }

    const content = document.createElement("div");
    content.className = "product-content";

    const title = document.createElement("h3");
    title.textContent = item.name;

    const description = document.createElement("p");
    description.textContent = item.description || "";

    const footer = document.createElement("div");
    footer.className = "card-footer";

    const price = document.createElement("span");
    price.className = "price";
    price.innerHTML = priceHtml;

    const addButton = document.createElement("button");
    addButton.className = "add";
    addButton.textContent = "+";
    addButton.setAttribute("aria-label", "Добавить " + item.name);

    addButton.onclick = () => openItem(item);

    content.append(title, description);
    footer.append(price, addButton);
    card.append(content, footer);

    box.appendChild(card);
  });
}

function openItem(item) {
  modalItem = item;
  modalOptionIndex = 0;

  document.getElementById("modalTitle").textContent = item.name;
  document.getElementById("modalDesc").textContent = item.description || "";

  const opts = document.getElementById("modalOptions");
  opts.innerHTML = "";

  if (item.options) {
    item.options.forEach((o, i) => {
      const label = document.createElement("label");
      label.className = "option";

      label.innerHTML =
        '<input type="radio" name="itemOption" ' +
        (i === 0 ? "checked" : "") +
        "> " +
        o.label +
        " — " +
        rub(o.price);

      label.querySelector("input").onchange = () => (modalOptionIndex = i);
      opts.appendChild(label);
    });
  }

  document.getElementById("modal").classList.remove("hidden");
}

function openQuickPick(name) {
  const item = menu.find(x => x.name === name);

  if (!item) {
    alert("Позиция временно недоступна");
    return;
  }

  openItem(item);
}

function addModalItem() {
  const option = modalItem.options?.[modalOptionIndex];
  const key = modalItem.name + "__" + (option?.label || "");
  const found = cart.find(x => x.key === key);

  if (found) {
    found.qty++;
  } else {
    cart.push({
      key,
      name: modalItem.name,
      category: modalItem.category,
      option: option?.label || "",
      price: option?.price ?? modalItem.price,
      qty: 1
    });
  }

  document.getElementById("modal").classList.add("hidden");
  updateCart();
}

function selectQuickCategory(category) {
  selectedCategory = category;
  renderCategories();
  renderMenu();

  document.getElementById("menu").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function updateCart() {
  document.getElementById("cartCount").textContent = cart.reduce(
    (s, x) => s + x.qty,
    0
  );

  const cartMeta = document.getElementById("cartMeta");

  if (cartMeta) {
    const cartQty = cart.reduce((s, x) => s + x.qty, 0);
    const cartSum = cart.reduce((s, x) => s + x.price * x.qty, 0);

    const word =
      cartQty === 1
        ? "позиция"
        : cartQty >= 2 && cartQty <= 4
        ? "позиции"
        : "позиций";

    cartMeta.textContent = cartQty + " " + word + " · " + rub(cartSum);
  }

  const list = document.getElementById("cartItems");
  list.innerHTML = "";

  cart.forEach((x, i) => {
    const row = document.createElement("div");
    row.className = "cart-row";

    row.innerHTML =
      "<div>" +
      "<strong>" +
      x.name +
      "</strong>" +
      '<div class="small">' +
      x.option +
      "</div>" +
      "<div>" +
      rub(x.price * x.qty) +
      "</div>" +
      "</div>" +
      '<div class="qty">' +
      '<button data-act="minus">−</button>' +
      "<span>" +
      x.qty +
      "</span>" +
      '<button data-act="plus">+</button>' +
      '<button data-act="delete" class="cart-delete">🗑</button>' +
      "</div>";

    row.querySelector('[data-act="minus"]').onclick = () => {
      x.qty--;
      if (x.qty <= 0) cart.splice(i, 1);
      updateCart();
    };

    row.querySelector('[data-act="plus"]').onclick = () => {
      x.qty++;
      updateCart();
    };

    row.querySelector('[data-act="delete"]').onclick = () => {
      cart.splice(i, 1);
      updateCart();
    };

    list.appendChild(row);
  });

  const sub = cart.reduce((s, x) => s + x.price * x.qty, 0);
  const discountActive = lunchDiscountActive();
  const goodsTotal = discountActive ? sub - Math.round(sub * 0.2) : sub;

  const isDelivery =
    document.querySelector('input[name="fulfillment"]:checked')?.value ===
    "delivery";

  const freeDeliveryLimit = 2000;

  const progressBox = document.getElementById("deliveryProgress");
  const progressFill = document.getElementById("deliveryProgressFill");
  const progressText = document.getElementById("deliveryProgressText");
  const progressAmount = document.getElementById("deliveryProgressAmount");

  if (isDelivery && progressBox) {
    progressBox.classList.remove("hidden");

    const progress = Math.min(goodsTotal / freeDeliveryLimit, 1);
    progressFill.style.width = progress * 100 + "%";

    if (goodsTotal >= freeDeliveryLimit) {
      progressText.textContent = "🎉 Бесплатная доставка!";
      progressAmount.textContent =
        rub(freeDeliveryLimit) + " / " + rub(freeDeliveryLimit);
    } else {
      const remaining = freeDeliveryLimit - goodsTotal;
            progressText.textContent =
        "До бесплатной доставки осталось " + rub(remaining);
      progressAmount.textContent =
        rub(goodsTotal) + " / " + rub(freeDeliveryLimit);
    }
  } else if (progressBox) {
    progressBox.classList.add("hidden");
  }

  const delivery = isDelivery ? (goodsTotal >= 2000 ? 0 : 200) : 0;

  const loyaltyRow = document.getElementById("loyaltyDiscountRow");
  if (loyaltyRow) {
    loyaltyRow.classList.add("hidden");
  }

  document.getElementById("subtotal").textContent = discountActive
    ? rub(goodsTotal) + "  (скидка −20%)"
    : rub(sub);

  document.getElementById("deliveryFee").textContent =
    isDelivery && goodsTotal >= 2000 ? "Бесплатно" : rub(delivery);

  document.getElementById("total").textContent = rub(goodsTotal + delivery);

  // === ДОПРОДАЖИ В КОРЗИНЕ ===
  const upsellBox = document.createElement("div");
  upsellBox.style.cssText =
    "margin-top:18px;padding:14px;background:#f5f1eb;border-radius:14px;color:#222;";

  const hasBurgerOrRoll = cart.some(
    item =>
      /бургер|ролл|чиабатт/i.test(item.name) ||
      /бургеры|роллы|чиабатты/i.test(item.category || "")
  );

  const hasCoffee = cart.some(
    item =>
      ["Кофе", "Холодный кофе", "Авторский кофе"].includes(item.category) ||
      /эспрессо|американо|капучино|латте|раф|флэт уайт|бамбл/i.test(item.name)
  );

  const upsellItems = [];

  if (hasBurgerOrRoll) {
    upsellItems.push({
      name: "Картофель фри",
      emoji: "🍟",
      subtitle: "Хрустящий гарнир"
    });
  }

  if (hasCoffee) {
    upsellItems.push(
      {
        name: "Профитроль дубайский",
        emoji: "🍫",
        subtitle: "Десерт к кофе"
      },
      {
        name: "Тарталетка «Яблоко-Корица»",
        emoji: "🍎",
        subtitle: "Нежная яблочная начинка"
      },
      {
        name: "Чизкейк в ассортименте",
        emoji: "🍰",
        subtitle: "Выберите любимый вкус"
      }
    );
  }

  if (upsellItems.length > 0) {
    upsellBox.innerHTML =
      '<div style="font-size:17px;font-weight:700;margin-bottom:6px;">😋 Добавим что-нибудь вкусное?</div>' +
      '<div style="font-size:13px;color:#666;margin-bottom:10px;">Отличное дополнение к вашему заказу</div>';

    upsellItems.forEach(suggestion => {
      const item = menu.find(x => x.name === suggestion.name);
      if (!item) return;
      if (cart.some(x => x.name === item.name)) return;

      const price = item.options
        ? Math.min(...item.options.map(o => o.price))
        : item.price;

      const row = document.createElement("div");
      row.style.cssText =
        "display:flex;align-items:center;gap:10px;padding:11px 0;border-top:1px solid #ddd;";

      const emoji = document.createElement("div");
      emoji.textContent = suggestion.emoji;
      emoji.style.cssText =
        "width:44px;height:44px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:12px;font-size:25px;";

      const info = document.createElement("div");
      info.style.cssText = "flex:1;min-width:0;";

      const name = document.createElement("div");
      name.textContent = item.name;
      name.style.cssText = "font-size:13px;font-weight:700;line-height:1.35;";

      const subtitle = document.createElement("div");
      subtitle.textContent = suggestion.subtitle;
      subtitle.style.cssText = "font-size:11px;color:#777;margin-top:3px;";

      const priceEl = document.createElement("div");
      priceEl.textContent = "от " + rub(discountedAmount(price));
      priceEl.style.cssText = "font-size:13px;font-weight:700;margin-top:4px;";

      info.appendChild(name);
      info.appendChild(subtitle);
      info.appendChild(priceEl);

      const button = document.createElement("button");
      button.textContent = "+";
      button.setAttribute("aria-label", "Добавить " + item.name);
      button.style.cssText =
        "width:36px;height:36px;flex-shrink:0;border:0;border-radius:11px;background:#222;color:#fff;font-size:23px;";

      button.onclick = () => {
        if (item.options) {
          openItem(item);
          return;
        }

        cart.push({
          key: item.name + "__",
          name: item.name,
          category: item.category,
          option: "",
          price: item.price,
          qty: 1
        });

        updateCart();
      };

      row.appendChild(emoji);
      row.appendChild(info);
      row.appendChild(button);
      upsellBox.appendChild(row);
    });

    if (upsellBox.children.length > 2) {
      list.appendChild(upsellBox);
    }
  }
}

function bind() {
  document.getElementById("openCart").onclick = () => {
    updateCart();
    document.getElementById("cartDrawer").classList.remove("hidden");
  };

  document.getElementById("closeCart").onclick = () => {
    document.getElementById("cartDrawer").classList.add("hidden");
  };

  document.getElementById("modalClose").onclick = () => {
    document.getElementById("modal").classList.add("hidden");
  };

  document.getElementById("modalAdd").onclick = addModalItem;

  document.querySelectorAll('input[name="fulfillment"]').forEach(r => {
    r.onchange = () => {
      const isDel =
        document.querySelector('input[name="fulfillment"]:checked').value ===
        "delivery";

      document.getElementById("deliveryFields").classList.toggle("hidden", !isDel);
      updateCart();
    };
  });

  document.getElementById("checkoutBtn").onclick = checkout;
}

async function checkout() {
  if (!cart.length) return alert("Корзина пустая.");

  const fulfillment = document.querySelector(
    'input[name="fulfillment"]:checked'
  ).value;

  const payment = document.querySelector('input[name="payment"]:checked').value;

  const name = document.getElementById("name").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const address = document.getElementById("address").value.trim();
  const comment = document.getElementById("comment").value.trim();

  if (!name || !phone) return alert("Укажите имя и телефон.");
  if (fulfillment === "delivery" && !address)
    return alert("Укажите адрес доставки.");

  const originalSubtotal = cart.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );

  const discountActive = lunchDiscountActive();
  const discount = discountActive ? Math.round(originalSubtotal * 0.2) : 0;
  const goodsTotal = originalSubtotal - discount;

  const fee = fulfillment === "delivery" ? (goodsTotal >= 2000 ? 0 : 200) : 0;

  const order = {
    createdAt: new Date().toISOString(),
    source: "vk",
    customer: { name, phone, address, comment },
    fulfillment,
    payment,
    items: cart,
    originalSubtotal,
    discount,
    loyaltyDiscount: 0,
    subtotal: goodsTotal,
    deliveryFee: fee,
    total: goodsTotal + fee
  };

  localStorage.setItem("av_last_order", JSON.stringify(order));

  const NL = String.fromCharCode(10);

  const itemsText = cart
    .map(function (item, index) {
      const opt = item.option ? " (" + item.option + ")" : "";
      return (
        index +
        1 +
        ". " +
        item.name +
        opt +
        " × " +
        item.qty +
        " = " +
        rub(item.price * item.qty)
      );
    })
    .join(NL);

  const text =
    "🔵 ЗАКАЗ ИЗ ВКОНТАКТЕ" + NL + NL +
    "👤 Клиент: " + name + NL +
    "📞 Телефон: " + phone + NL + NL +
    "🍔 Состав заказа:" + NL +
    itemsText +
    NL + NL + "💵 Товары: " + rub(originalSubtotal) +
    (discountActive
      ? NL + "🔥 Скидка 20% (12:00–16:00 МСК): −" + rub(discount)
      : "") +
    (fulfillment === "delivery"
      ? NL + "🚗 Доставка: " + (fee === 0 ? "Бесплатно" : rub(fee))
      : NL + "🚶 Самовывоз") +
    NL + "💰 ИТОГО: " + rub(order.total) +
    (fulfillment === "delivery"
      ? NL + NL + "📍 Адрес: " + address
      : NL + NL + "📍 Самовывоз: Вокзальная площадь, 1А (вход со стороны вокзала)") +
    NL + NL + "💳 Оплата: " +
    (payment === "cash"
      ? "Наличными при получении"
      : "QR-кодом при получении") +
    NL + NL + "💬 Комментарий: " + (comment || "Нет");

  try {
    const response = await fetch(API_BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        text: text,
        source: "vk",
        initData: "",
        telegramUserId: null,
        originalSubtotal: originalSubtotal,
        pointsToRedeem: 0,
        deliveryFee: fee,
        fulfillment: fulfillment,
        payment: payment,
        customer: { name, phone, address, comment },
        items: cart,
        total: goodsTotal + fee
      })
    });

    const result = await response.json();

       if (!response.ok) {
      console.error("Ошибка отправки:", result);
      alert("Ошибка: " + JSON.stringify(result));
      return;
    }


    cart = [];
    updateCart();

    document.getElementById("cartDrawer").classList.add("hidden");

    alert(
      "✅ Заказ успешно оформлен!" + NL + NL +
      "Мы получили ваш заказ и уже передали его на кухню." + NL +
      "При необходимости администратор свяжется с вами по телефону."
    );
  } catch (error) {
    console.error(error);
    alert("Заказ сформирован, но произошла ошибка при отправке.");
  }
}


boot();

function bindLoyaltyRules() {
  const modal = document.getElementById("loyaltyRulesModal");
  const openBtn = document.getElementById("loyaltyRulesBtn");
  const closeBtn = document.getElementById("loyaltyRulesClose");
  const backBtn = document.getElementById("loyaltyRulesBack");

  if (!modal || !openBtn) return;

  const close = () => {
    modal.classList.add("hidden");
    document.body.classList.remove("loyalty-rules-open");
    openBtn.focus();
  };

  openBtn.addEventListener("click", () => {
    modal.classList.remove("hidden");
    document.body.classList.add("loyalty-rules-open");
    if (closeBtn) closeBtn.focus();
  });

  if (closeBtn) closeBtn.addEventListener("click", close);
  if (backBtn) backBtn.addEventListener("click", close);
  modal.addEventListener("click", event => {
    if (event.target === modal) close();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modal.classList.contains("hidden")) close();
  });

  /* ===== AV REAL WINTER SNOW ===== */
  (() => {
    const snowContainer = document.getElementById("winterSnow");

    if (!snowContainer || snowContainer.dataset.initialized) return;

    snowContainer.dataset.initialized = "true";

    const style = document.createElement("style");

    style.textContent =
      "#winterSnow {" +
      "position: fixed !important;" +
      "inset: 0 !important;" +
      "width: 100% !important;" +
      "height: 100% !important;" +
      "overflow: hidden !important;" +
      "pointer-events: none !important;" +
      "z-index: 2147483647 !important;" +
      "}" +
      ".av-snowflake {" +
      "position: absolute;" +
      "top: -20px;" +
      "color: white;" +
      "pointer-events: none;" +
      "user-select: none;" +
      "text-shadow: 0 0 4px rgba(255,255,255,.5);" +
      "animation: avSnowMove linear infinite;" +
      "}" +
      "@keyframes avSnowMove {" +
      "0% { transform: translate3d(0, -10vh, 0) rotate(0deg); }" +
      "100% { transform: translate3d(var(--snow-drift), 110vh, 0) rotate(360deg); }" +
      "}";

    document.head.appendChild(style);

    for (let i = 0; i < 50; i++) {
      const flake = document.createElement("span");

      flake.className = "av-snowflake";
      flake.textContent = "❄";

      flake.style.left = Math.random() * 100 + "%";
      flake.style.fontSize = 8 + Math.random() * 14 + "px";
      flake.style.opacity = 0.3 + Math.random() * 0.7;
      flake.style.animationDuration = 7 + Math.random() * 13 + "s";
      flake.style.animationDelay = -Math.random() * 20 + "s";

      flake.style.setProperty(
        "--snow-drift",
        Math.random() * 120 - 60 + "px"
      );

      snowContainer.appendChild(flake);
    }
  })();
}


