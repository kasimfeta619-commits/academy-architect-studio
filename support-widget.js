document.addEventListener('DOMContentLoaded', async function () {
  if (document.querySelector('.support-widget')) return;

  async function getSupabaseClient() {
    if (typeof window.getSupabaseClient !== 'function') {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'supabase-client.js';
        script.onload = resolve;
        script.onerror = () => reject(new Error('Could not load Supabase client.'));
        document.head.appendChild(script);
      });
    }
    return window.getSupabaseClient();
  }

  function toSofiaISOString(dateValue, timeValue) {
    return window.toSofiaISOString(dateValue, timeValue);
  }

  function escapeAttribute(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character]);
  }

  const translations = {
    bg: {
      title: "Здравей! Какво планираш?",
      message: "Избери откъде да започнем — ще те насоча към следващата стъпка.",
      opt1: "Индивидуален проект",
      opt1Hint: "Къща, апартамент или офис",
      opt2: "Ориентировъчна цена",
      opt2Hint: "Бърза сметка за бюджета",
      opt3: "AI планер",
      opt3Hint: "Първа идея за разпределение",
      quickBooking: "Запази час",
      quickBookingHint: "Избери дата и свободен час",
      opt5: "Разглеждам засега",
      step1Title: "Стъпка 1 от 3 · Тип имот",
      sub1: "Семейна къща",
      sub2: "Жилищен апартамент",
      sub3: "Офис или бизнес площ",
      back: "← Назад",
      step2Title: "Стъпка 2 от 3 · Локация",
      loc1: "София или голям град",
      loc2: "Извънградско или планина",
      loc3: "По морето",
      step3Title: "Стъпка 3 от 3 · Срок",
      time1: "В най-скоро време",
      time2: "След 6 месеца или повече",
      time3: "Засега събирам идеи",
      triggerText: "Консултант",
      triggerHint: "Проект · бюджет · среща",
      brandLabel: "ACADEMY ARCHITECT STUDIO",
      agentLabel: "Архитектурен помощник",
      msgNo: "Разгледай спокойно проектите. Можеш да се върнеш към помощника по всяко време.",
      msgEstimator: "Въведи основните параметри и получи начална оценка за бюджета.",
      btnEstimator: "Отвори калкулатора",
      msgAi: "Създай първоначална идея за разпределение с AI планера.",
      btnAi: "Отвори AI планера",
      msgProject: "Нека започнем с няколко кратки въпроса. За какъв тип имот е проектът?",
      msgLoc: "Къде ще се намира бъдещият обект?",
      msgTime: "Кога планираш да започнеш?",
      
      // Текстове за запазване на час
      msgBookingDate: "Избери дата за консултация с архитект:",
      msgBookingTime: "Избери свободен час (през половин час):",
      msgBookingDetails: "Въведи име и телефон за потвърждение:",
      namePlaceholder: "Вашето име",
      phonePlaceholder: "Телефон за връзка (+359...)",
      confirmBookingBtn: "Запази часа сега",
      msgBookingDone: "Часът е запазен успешно. Очакваме срещата ви.",
      btnHome: "Към началната страница"
    },
    en: {
      title: "Hello! What are you planning?",
      message: "Choose a starting point and I’ll guide you through the next step.",
      opt1: "Custom architecture project",
      opt1Hint: "House, apartment, or workplace",
      opt2: "Project cost estimate",
      opt2Hint: "A quick first budget check",
      opt3: "AI space planner",
      opt3Hint: "Explore an initial layout",
      quickBooking: "Book a consultation",
      quickBookingHint: "Choose a date and available time",
      opt5: "Just browsing",
      step1Title: "Step 1 of 3 · Property type",
      sub1: "Family house",
      sub2: "Residential apartment",
      sub3: "Office or business space",
      back: "← Back",
      step2Title: "Step 2 of 3 · Location",
      loc1: "Sofia or major city",
      loc2: "Countryside or mountain",
      loc3: "By the sea",
      step3Title: "Step 3 of 3 · Timeline",
      time1: "As soon as possible",
      time2: "In 6 months or more",
      time3: "Just gathering ideas",
      triggerText: "Consultant",
      triggerHint: "Projects · budget · booking",
      brandLabel: "ACADEMY ARCHITECT STUDIO",
      agentLabel: "Architecture assistant",
      msgNo: "Take your time exploring the projects. You can return to the assistant whenever you like.",
      msgEstimator: "Enter a few project details to get an initial budget estimate.",
      btnEstimator: "Open cost calculator",
      msgAi: "Create an initial layout idea with the AI planner.",
      btnAi: "Open AI planner",
      msgProject: "Let’s start with a few quick questions. What type of property is this for?",
      msgLoc: "Where will the project be located?",
      msgTime: "When are you planning to start?",
      
      msgBookingDate: "Select a date for consultation with the architect:",
      msgBookingTime: "Select an available time slot:",
      msgBookingDetails: "Enter your name and phone to confirm:",
      namePlaceholder: "Your Name",
      phonePlaceholder: "Phone Number (+359...)",
      confirmBookingBtn: "Book Slot Now",
      msgBookingDone: "Your consultation is booked. We look forward to meeting you.",
      btnHome: "To Homepage"
    }
  };

  function getCurrentLang() {
    const language = localStorage.getItem('siteLang');
    return language === 'en' ? 'en' : 'bg';
  }

  const widget = document.createElement('aside');
  widget.className = 'support-widget is-collapsed';
  widget.setAttribute('aria-label', 'Интелигентен помощник');

  let currentView = 'home';
  let clientData = { type: '', location: '', timeline: '', date: '', time: '', name: '', phone: '' };
  const workingHours = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00"];
  let bookedSlotsForDate = [];

  async function fetchBookedSlots(dateVal) {
    try {
      const client = await getSupabaseClient();
      const { data, error } = await client.rpc('get_booked_slots', { target_date: dateVal });
      if (error) throw error;
      return (data || []).map((row) => String(row.slot_time).slice(0, 5));
    } catch (error) {
      console.error('Could not load available appointment slots.', error);
      return workingHours.slice();
    }
  }

  function renderHomeAction(action, label, hint) {
    return `
      <button class="support-option" type="button" data-action="${action}">
        <span class="support-option-copy">
          <strong>${label}</strong>
          <span>${hint}</span>
        </span>
        <span class="support-option-arrow" aria-hidden="true">↗</span>
      </button>
    `;
  }

  async function renderWidgetContent() {
    const lang = getCurrentLang();
    const t = translations[lang];

    let messageText = t.message;
    let contentHTML = '';

    if (currentView === 'home') {
      messageText = t.message;
      contentHTML = `
        <button class="support-quick-booking" type="button" data-action="go-booking">
          <span class="support-quick-booking-copy">
            <strong>${t.quickBooking}</strong>
            <span>${t.quickBookingHint}</span>
          </span>
          <span class="support-quick-booking-arrow" aria-hidden="true">↗</span>
        </button>
        <div class="support-options" role="group" aria-label="${t.agentLabel}">
          ${renderHomeAction('go-project', t.opt1, t.opt1Hint)}
          ${renderHomeAction('go-estimator', t.opt2, t.opt2Hint)}
          ${renderHomeAction('go-ai', t.opt3, t.opt3Hint)}
          <button class="support-option support-option-muted" type="button" data-action="go-no">
            <span class="support-option-copy"><strong>${t.opt5}</strong></span>
            <span class="support-option-arrow" aria-hidden="true">↗</span>
          </button>
        </div>
      `;
    } else if (currentView === 'project-step1') {
      messageText = t.msgProject;
      contentHTML = `
        <div class="support-choice-group" role="group">
          <span class="support-step-label">${t.step1Title}</span>
          <button class="support-option" type="button" data-sub="house">${t.sub1}</button>
          <button class="support-option" type="button" data-sub="apartment">${t.sub2}</button>
          <button class="support-option" type="button" data-sub="office">${t.sub3}</button>
          <button class="support-option support-option-muted" type="button" data-action="back-home">${t.back}</button>
        </div>
      `;
    } else if (currentView === 'project-step2') {
      messageText = t.msgLoc;
      contentHTML = `
        <div class="support-choice-group" role="group">
          <span class="support-step-label">${t.step2Title}</span>
          <button class="support-option" type="button" data-loc="sofia">${t.loc1}</button>
          <button class="support-option" type="button" data-loc="nature">${t.loc2}</button>
          <button class="support-option" type="button" data-loc="sea">${t.loc3}</button>
          <button class="support-option support-option-muted" type="button" data-action="back-step1">${t.back}</button>
        </div>
      `;
    } else if (currentView === 'project-step3') {
      messageText = t.msgTime;
      contentHTML = `
        <div class="support-choice-group" role="group">
          <span class="support-step-label">${t.step3Title}</span>
          <button class="support-option" type="button" data-time="soon">${t.time1}</button>
          <button class="support-option" type="button" data-time="later">${t.time2}</button>
          <button class="support-option" type="button" data-time="ideas">${t.time3}</button>
          <button class="support-option support-option-muted" type="button" data-action="back-step2">${t.back}</button>
        </div>
      `;
    } else if (currentView === 'booking-date') {
      messageText = t.msgBookingDate;
      contentHTML = `
        <div class="support-choice-group" role="group">
          <label class="support-field">
            <span>${lang === 'en' ? 'Consultation date' : 'Дата за консултация'}</span>
            <input type="date" class="support-date-input" value="${escapeAttribute(clientData.date)}" aria-label="${lang === 'en' ? 'Consultation date' : 'Дата за консултация'}" required>
          </label>
          <button class="support-next-date support-option" type="button">${lang === 'en' ? 'Choose a time' : 'Избери час'}</button>
          <button class="support-option support-option-muted" type="button" data-action="back-home">${t.back}</button>
        </div>
      `;
    } else if (currentView === 'booking-time') {
      messageText = t.msgBookingTime;
      let slotsHtml = '';
      workingHours.forEach(slot => {
        const isTaken = bookedSlotsForDate.includes(slot);
        slotsHtml += `<button type="button" class="slot-pick-btn" data-slot="${slot}" ${isTaken ? 'disabled aria-label="' + slot + ' ' + (lang === 'en' ? 'unavailable' : 'зает') + '"' : ''}>${slot}</button>`;
      });

      contentHTML = `
        <div class="support-choice-group" role="group">
          <div class="support-slot-grid" role="group" aria-label="${lang === 'en' ? 'Available times' : 'Свободни часове'}">
            ${slotsHtml}
          </div>
          <button class="support-option support-option-muted" type="button" data-action="back-booking-date">${t.back}</button>
        </div>
      `;
    } else if (currentView === 'booking-details') {
      messageText = t.msgBookingDetails;
      contentHTML = `
        <div class="support-choice-group" role="group">
          <label class="support-field">
            <span>${lang === 'en' ? 'Full name' : 'Име и фамилия'}</span>
            <input type="text" placeholder="${t.namePlaceholder}" class="support-name-input" value="${escapeAttribute(clientData.name)}" autocomplete="name" required>
          </label>
          <label class="support-field">
            <span>${lang === 'en' ? 'Phone number' : 'Телефон за връзка'}</span>
            <input type="tel" placeholder="${t.phonePlaceholder}" class="support-phone-input" value="${escapeAttribute(clientData.phone)}" autocomplete="tel" required>
          </label>
          <button class="support-confirm-booking support-option" type="button">${t.confirmBookingBtn}</button>
          <button class="support-option support-option-muted" type="button" data-action="back-booking-time">${t.back}</button>
        </div>
      `;
    } else if (currentView === 'booking-done') {
      messageText = t.msgBookingDone;
      contentHTML = `
        <a class="support-option support-action" href="index.html">${t.btnHome}</a>
      `;
    } else if (currentView === 'msg-no') {
      messageText = t.msgNo;
      contentHTML = `<button class="support-option support-option-muted" type="button" data-action="back-home">${lang === 'en' ? 'Home' : 'Начало'}</button>`;
    } else if (currentView === 'msg-estimator') {
      messageText = t.msgEstimator;
      contentHTML = `
        <a class="support-option support-action" href="estimator.html">${t.btnEstimator}</a>
        <button class="support-option support-option-muted" type="button" data-action="back-home">${t.back}</button>
      `;
    } else if (currentView === 'msg-ai') {
      messageText = t.msgAi;
      contentHTML = `
        <a class="support-option support-action" href="planner.html">${t.btnAi}</a>
        <button class="support-option support-option-muted" type="button" data-action="back-home">${t.back}</button>
      `;
    }

    const isOpen = !widget.classList.contains('is-collapsed');

    widget.innerHTML = `
      <div id="support-panel" class="support-screen" role="dialog" aria-modal="false" aria-labelledby="support-title" aria-describedby="support-message">
        <div class="support-header">
          <span class="support-mark" aria-hidden="true">АС</span>
          <div class="support-agent">
            <span class="support-agent-label">${t.brandLabel}</span>
            <strong>${t.agentLabel}</strong>
          </div>
          <button class="support-close" type="button" aria-label="${lang === 'en' ? 'Close assistant' : 'Затвори помощника'}">×</button>
        </div>
        <div class="support-copy">
          <strong id="support-title" tabindex="-1">${t.title}</strong>
          <span id="support-message" class="support-message" role="status" aria-live="polite">${messageText}</span>
        </div>
        <div class="support-content">${contentHTML}</div>
      </div>
      <button class="support-trigger" type="button" aria-haspopup="dialog" aria-controls="support-panel" aria-expanded="${isOpen}" aria-label="${lang === 'en' ? 'Open the assistant' : 'Отвори помощника'}">
        <span class="support-trigger-mark" aria-hidden="true">АС</span>
        <span class="support-trigger-copy">
          <strong>${t.triggerText}</strong>
          <span>${t.triggerHint}</span>
        </span>
        <span class="support-trigger-arrow" aria-hidden="true">↗</span>
      </button>
    `;

    attachListeners();
    if (isOpen) widget.querySelector('#support-title')?.focus({ preventScroll: true });
  }

  await renderWidgetContent();
  document.body.appendChild(widget);
  window.addEventListener('site-language-change', async () => {
    const wasOpen = !widget.classList.contains('is-collapsed');
    await renderWidgetContent();
    widget.querySelector(wasOpen ? '.support-close' : '.support-trigger')?.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !widget.classList.contains('is-collapsed')) {
      widget.classList.add('is-collapsed');
      widget.querySelector('.support-trigger')?.focus();
      widget.querySelector('.support-trigger')?.setAttribute('aria-expanded', 'false');
    }
  });

  function attachListeners() {
    const closeBtn = widget.querySelector('.support-close');
    const triggerBtn = widget.querySelector('.support-trigger');
    const screenBody = widget.querySelector('.support-screen');

    if (closeBtn) {
      closeBtn.onclick = () => {
        widget.classList.add('is-collapsed');
        triggerBtn?.setAttribute('aria-expanded', 'false');
        triggerBtn?.focus();
      };
    }
    if (triggerBtn) {
      triggerBtn.onclick = () => {
        widget.classList.remove('is-collapsed');
        triggerBtn.setAttribute('aria-expanded', 'true');
        closeBtn?.focus();
      };
    }

    if (screenBody) {
      screenBody.onclick = async function (event) {
        const target = event.target;

        const actionBtn = target.closest('[data-action]');
        if (actionBtn) {
          const act = actionBtn.dataset.action;
          if (act === 'go-project') currentView = 'project-step1';
          else if (act === 'go-estimator') currentView = 'msg-estimator';
          else if (act === 'go-ai') currentView = 'msg-ai';
          else if (act === 'go-booking') currentView = 'booking-date';
          else if (act === 'go-no') currentView = 'msg-no';
          else if (act === 'back-home') currentView = 'home';
          else if (act === 'back-step1') currentView = 'project-step1';
          else if (act === 'back-step2') currentView = 'project-step2';
          else if (act === 'back-step3') currentView = 'project-step3';
          else if (act === 'back-booking-date') currentView = 'booking-date';
          else if (act === 'back-booking-time') currentView = 'booking-time';

          await renderWidgetContent();
          return;
        }

        const subBtn = target.closest('[data-sub]');
        if (subBtn) {
          clientData.type = subBtn.dataset.sub;
          currentView = 'project-step2';
          await renderWidgetContent();
          return;
        }

        const locBtn = target.closest('[data-loc]');
        if (locBtn) {
          clientData.location = locBtn.dataset.loc;
          currentView = 'project-step3';
          await renderWidgetContent();
          return;
        }

        const timeBtn = target.closest('[data-time]');
        if (timeBtn) {
          clientData.timeline = timeBtn.dataset.time;
          currentView = 'booking-date';
          await renderWidgetContent();
          return;
        }

        // Стъпка 1 от запазването: Избор на дата
        if (target.classList.contains('support-next-date')) {
          const dateInput = widget.querySelector('.support-date-input');
          const val = dateInput ? dateInput.value : '';
          const lang = getCurrentLang();
          if (!val) {
            alert(lang === 'en' ? 'Please select a date.' : 'Моля, изберете дата.');
            return;
          }
          clientData.date = val;
          bookedSlotsForDate = await fetchBookedSlots(val);
          currentView = 'booking-time';
          await renderWidgetContent();
          return;
        }

        // Стъпка 2 от запазването: Избор на свободен час
        const slotBtn = target.closest('.slot-pick-btn');
        if (slotBtn && !slotBtn.disabled) {
          clientData.time = slotBtn.dataset.slot;
          currentView = 'booking-details';
          await renderWidgetContent();
          return;
        }

        // Стъпка 3: Финално потвърждение и запис в Supabase
        if (target.classList.contains('support-confirm-booking')) {
          const nameInput = widget.querySelector('.support-name-input');
          const phoneInput = widget.querySelector('.support-phone-input');
          
          clientData.name = nameInput ? nameInput.value.trim() : '';
          clientData.phone = phoneInput ? phoneInput.value.trim() : '';
          const lang = getCurrentLang();

          if (!clientData.name || !clientData.phone) {
            alert(lang === 'en' ? 'Please fill in your name and phone.' : 'Моля, попълнете име и телефон.');
            return;
          }

          const serviceName = clientData.type
            ? `Консултация от уиджиет [Тип: ${clientData.type}, Локация: ${clientData.location}]`
            : 'Директен час през уиджиет';

          try {
            const client = await getSupabaseClient();
            const { error } = await client.from('service_requests').insert({
              request_type: 'booking',
              name: clientData.name,
              phone: clientData.phone,
              service_type: serviceName,
              appointment_at: toSofiaISOString(clientData.date, clientData.time),
            });
            if (error) throw error;
            currentView = 'booking-done';
            await renderWidgetContent();
          } catch (error) {
            console.error('Widget booking submission failed.', error);
            alert(lang === 'en' ? 'The booking could not be saved. Please choose another slot and try again.' : 'Часът не бе запазен. Изберете друг час и опитайте отново.');
            bookedSlotsForDate = await fetchBookedSlots(clientData.date);
            currentView = 'booking-time';
            await renderWidgetContent();
          }
          return;
        }
      };
    }
  }

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setTimeout(async () => {
        const wasOpen = !widget.classList.contains('is-collapsed');
        await renderWidgetContent();
        if (wasOpen) widget.classList.remove('is-collapsed');
      }, 50);
    });
  });
});
