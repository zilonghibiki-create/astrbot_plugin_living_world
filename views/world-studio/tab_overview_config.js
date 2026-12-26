function getSubjectDisplayInfo() {
  const meta = getAppliedPackMeta();
  const subj = meta.travel_subject === "character_solo" ? "character_solo" : "mobile_base";
  const baseName = String(meta.base_name || "").trim() || (subj === "character_solo" ? "固定住所" : "移动住所");
  const charName = String(meta.character_name || "").trim();
  return { subj, baseName, charName };
}

function formatLocationPhrase(subj, baseName, charName, city) {
  if (!city) return `${baseName}日常`;
  if (subj === "character_solo") {
    return `${charName ? `${charName} ` : ""}当前位于 ${city}`;
  }
  return `${baseName} 停靠在 ${city}`;
}

function formatPrevDayStr(dateStr) {
  const m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const dt = new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10) - 1));
  return Number.isNaN(dt.getTime()) ? "" : `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function formatNextDayStr(dateStr) {
  const m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "明日";
  const dt = new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10) + 1));
  return Number.isNaN(dt.getTime()) ? "明日" : `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function computeThreeDayOverview() {
  if (hostConnected && isPlainObj(appliedThreeDayOverview)) {
    const y = isPlainObj(appliedThreeDayOverview.yesterday) ? appliedThreeDayOverview.yesterday : {};
    const t = isPlainObj(appliedThreeDayOverview.today) ? appliedThreeDayOverview.today : {};
    const tm = isPlainObj(appliedThreeDayOverview.tomorrow) ? appliedThreeDayOverview.tomorrow : {};
    return {
      yesterday: {
        hasRecord: Boolean(y.has_record), isExactYesterday: Boolean(y.is_exact_yesterday),
        date: String(y.date_label || y.date || "暂无"), travelText: String(y.travel_text || "暂无记录"),
        weather: y.weather ? `天气：${y.weather}` : "",
        activities: (Array.isArray(y.activities) ? y.activities : []).map(x => String(x || ""))
      },
      today: {
        date: String(t.date || "今日"), isStaleDay: Boolean(t.is_stale_day),
        expectedToday: String(t.expected_today || t.date || ""),
        storedDate: String(t.stored_date || (isPlainObj(worldState) ? worldState.date : "") || ""),
        travelText: String(t.travel_text || "-"), subjectNote: String(t.subject_note || ""),
        activities: (Array.isArray(t.activities) ? t.activities : []).map(x => String(x || ""))
      },
      tomorrow: { date: String(tm.date || "明日"), travelText: String(tm.travel_text || "-"), note: String(tm.note || "") }
    };
  }
  const st = isPlainObj(worldState) ? worldState : {};
  const tr = isPlainObj(st.travel) ? st.travel : {};
  const todayDate = String(st.date || "");
  const { subj: appSubj, baseName, charName } = getSubjectDisplayInfo();
  const subj = (st.travel_subject === "character_solo" || st.travel_subject === "mobile_base") ? st.travel_subject : appSubj;
  return {
    yesterday: { hasRecord: false, date: todayDate ? formatPrevDayStr(todayDate) : "暂无", travelText: "离线模式暂无昨日记录", weather: "", activities: [] },
    today: { date: todayDate || "今日", isStaleDay: false, expectedToday: todayDate || "今日", storedDate: todayDate, travelText: formatLocationPhrase(subj, baseName, charName, tr.city), subjectNote: "", activities: [] },
    tomorrow: { date: todayDate ? formatNextDayStr(todayDate) : "明日", travelText: "离线预览：明日行程将在运行后生成", note: "" }
  };
}

function renderDayActivitiesList(elId, items, emptyText) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.innerHTML = "";
  if (!items || !items.length) {
    if (emptyText) { const h = document.createElement("div"); h.className = "hint"; h.textContent = emptyText; el.appendChild(h); }
    return;
  }
  const ul = document.createElement("ul"); ul.className = "day-card-list";
  items.forEach(txt => { const li = document.createElement("li"); li.textContent = String(txt || ""); ul.appendChild(li); });
  el.appendChild(ul);
}

function switchScheduleDay(day) {
  if (day !== "yesterday" && day !== "today") return;
  t0ScheduleDay = day;
  document.getElementById("t0DayCardYesterday")?.classList.toggle("selected-day", day === "yesterday");
  document.getElementById("t0DayCardToday")?.classList.toggle("selected-day", day === "today");
  renderOverviewTimeline();
}

function toggleTimeNotation() {
  t0TimeNotation = t0TimeNotation === "traditional" ? "numeric" : "traditional";
  const pill = document.getElementById("t0TimeNotationPill");
  if (pill) pill.classList.toggle("right", t0TimeNotation === "traditional");
  renderOverviewClockAndTimeline();
}

function toggleCustomWeatherPop() {
  document.getElementById("t0CustomWeatherPop")?.classList.toggle("open");
}

async function submitCustomWeather() {
  const txt = (document.getElementById("cwInput")?.value || "").trim();
  if (!txt) return showToast("请输入天气描述。", "err");
  const cat = document.getElementById("cwCat")?.value || "clear";
  const td = safeInt(document.getElementById("cwTempDelta")?.value, 0, -25, 25);
  const savePool = Boolean(document.getElementById("cwSavePool")?.checked);
  if (!hostConnected) {
    worldState.weather = txt;
    worldState.weather_category = cat;
    worldState.weather_precursor = "已手动设定今日天象";
    if (savePool && Array.isArray(pack.world_config.weathers)) {
      pack.world_config.weathers.unshift(`${txt}|${cat}`);
      renderTab3WeatherList();
    }
    document.getElementById("t0CustomWeatherPop")?.classList.remove("open");
    renderOverview();
    return showToast(`离线预览：已切换今日天气为「${txt}」。`, "ok");
  }
  if (writeOpInFlight) return showToast("上一笔请求处理中，请稍候。", "info");
  const myStateMutSeq = ++stateMutSeq;
  bootstrapInvalidateSeq += 1; inFlightMutations += 1; setWriteBusy(true);
  try {
    const res = await apiCall("POST", "action/set_weather", {
      weather_text: txt, category: cat, temp_delta: td, save_to_pool: savePool
    });
    bootstrapInvalidateSeq += 1;
    document.getElementById("t0CustomWeatherPop")?.classList.remove("open");
    const pl = extractPayload(res);
    if (myStateMutSeq === stateMutSeq && pl) {
      applyBootstrapPayload(pl, { syncPack: savePool && !packDirty, applyLiveState: true });
    }
    showToast(res.message || `已更新今日天气为「${txt}」。`, "ok");
  } catch (err) {
    bootstrapInvalidateSeq += 1;
    showToast(err.message || String(err), "err");
  } finally {
    inFlightMutations = Math.max(0, inFlightMutations - 1); setWriteBusy(false);
  }
}


function formatClockTime(hour, minute, style) {
  const numeric = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  if (style === "ancient" || style === "xianxia") {
    const branches = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    const index = Math.floor((hour + 1) / 2) % 12;
    const periods = (hour + 1) % 2 ? ["正", "三刻"] : ["初", "二刻"];
    return `${branches[index]}时${periods[minute < 30 ? 0 : 1]}`;
  }
  if (style === "wasteland") {
    const period = hour < 6 ? "深夜值守" : hour < 10 ? "晨哨时段" : hour < 14 ? "日间巡检" : hour < 18 ? "午后执勤" : "暮色回营";
    return `${period} ${numeric}`;
  }
  const period = hour < 6 ? "凌晨" : hour < 9 ? "清晨" : hour < 12 ? "上午" : hour < 14 ? "午间" : hour < 18 ? "午后" : hour < 21 ? "傍晚" : "夜里";
  const minutes = minute < 10 ? "整" : minute >= 20 && minute <= 40 ? "半" : `${minute}分`;
  return `${period}${hour % 12 || 12}点${minutes}`;
}

function currentOverviewClock() {
  const sample = isPlainObj(uiExtras.clock) ? uiExtras.clock : {};
  const elapsed = Math.max(0, performance.now() - clockReceivedAt);
  const companion = sample.source === "private_companion";
  const companionDateEnded = Math.floor(sample.wall_time_ms / MS_PER_DAY) !== Math.floor((sample.wall_time_ms + elapsed) / MS_PER_DAY);
  const expired = companion && (!(elapsed < sample.lease_remaining_ms) || companionDateEnded);
  const wall = expired && isPlainObj(sample.fallback) ? sample.fallback : sample;
  const hasWallTime = Number.isFinite(wall.wall_time_ms);
  const now = hasWallTime ? new Date(wall.wall_time_ms + elapsed) : new Date();
  const actualTime = Number.isFinite(sample.sampled_at_ms) ? sample.sampled_at_ms + elapsed : Date.now();
  const meta = getAppliedPackMeta();
  let hour = hasWallTime ? now.getUTCHours() : (sample.hour ?? now.getHours());
  let minute = hasWallTime ? now.getUTCMinutes() : (sample.minute ?? now.getMinutes());
  let calendarDate = hasWallTime ? now.toISOString().slice(0, 10) : (sample.calendar_date || "");
  if (!hostConnected && hasWallTime && (!companion || expired) && (!meta.timezone_mode || meta.timezone_mode === "sync")) {
    // 同步模式从真实时间戳读取设备时间，有效陪伴日程优先使用其时区。
    const actualNow = new Date(actualTime);
    const localNow = new Date(actualTime - actualNow.getTimezoneOffset() * 60000);
    hour = localNow.getUTCHours();
    minute = localNow.getUTCMinutes();
    let localDate = localNow.toISOString().slice(0, 10);
    const context = companionDailyContext;
    if (context?.timezone && actualTime < Date.parse(context.stale_after)) {
      try {
        const parts = new Intl.DateTimeFormat("en-CA", {
          timeZone: context.timezone, year: "numeric", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", hourCycle: "h23",
        }).formatToParts(actualNow);
        const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
        const contextDate = `${fields.year}-${fields.month}-${fields.day}`;
        if (contextDate === context.effective_date) {
          localDate = contextDate;
          hour = Number(fields.hour);
          minute = Number(fields.minute);
        }
      } catch (_) {
        // 无法识别陪伴时区时继续使用设备时间。
      }
    }
    if (meta.calendar_mode !== "era") calendarDate = localDate;
  }
  const style = sample.world_style || meta.world_style || "modern";
  return {
    ...sample,
    source: companion && !expired ? "private_companion" : "living_world",
    expired,
    calendar_date: calendarDate,
    calendar_display: calendarDate === wall.calendar_date ? wall.calendar_display : calendarDate,
    wall_time_ms: hasWallTime ? now.getTime() : null,
    actual_time_ms: actualTime,
    world_style: style,
    time_numeric: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    time_traditional: formatClockTime(hour, minute, style),
  };
}

function minuteLabel(offset) {
  const minute = offset % MINUTES_PER_DAY;
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function formatSlotTimeDisplay(start, end, style, startOffset, endOffset) {
  const format = (time, offset) => {
    const [hour, minute] = time.split(":").map(Number);
    const clock = t0TimeNotation === "traditional" && (style === "ancient" || style === "xianxia")
      && Number.isInteger(hour) && Number.isInteger(minute) ? formatClockTime(hour, minute, style) : time;
    const day = Math.floor(offset / MINUTES_PER_DAY);
    return day > 0 ? `${day === 1 ? "次日" : `第${day + 1}日`} ${clock}` : clock;
  };
  return `${format(start, startOffset)} - ${format(end, endOffset)}`;
}

function renderOverviewClockAndTimeline(onlyIfClockChanged = false) {
  const clk = currentOverviewClock();
  const fresh = clk.actual_time_ms < Date.parse(companionDailyContext?.stale_after);
  const minuteKey = `${clk.calendar_date} ${clk.time_numeric} ${fresh}`;
  if (onlyIfClockChanged && renderedOverviewMinute === minuteKey) return;
  renderedOverviewMinute = minuteKey;
  const dEl = document.getElementById("t0EraDate"), cEl = document.getElementById("t0EraClock"), tLbl = document.getElementById("t0TradLabel"), pill = document.getElementById("t0TimeNotationPill");
  if (dEl) dEl.textContent = clk.display_date || clk.calendar_display || worldState.date || "-";
  if (cEl) cEl.textContent = t0TimeNotation === "traditional" ? clk.time_traditional : clk.time_numeric;
  if (tLbl) tLbl.textContent = clk.trad_label || "时段";
  if (pill) pill.classList.toggle("right", t0TimeNotation === "traditional");
  renderIntegrationStatus(integrationStatus, clk.expired);
  renderOverviewTimeline(clk);
  renderOverviewPersonAndWeather();
  renderStudioPeopleList();
}

function renderOverviewPersonAndWeather() {
  const st = liveTimelineState || worldState || {};
  const setText = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };
  const energy = safeInt(st.physio_state?.energy ?? dynamicState?.energy, 78, 0, 100);
  const bar = document.getElementById("hudEnergyBar");
  if (bar) bar.style.width = `${energy}%`;
  setText("hudEnergyVal", `${energy} / 100`);
  setText("hudOutfitLine", uiExtras.today_outfit || "随心搭配");
  setText("hudBodyCondLine", uiExtras.body_condition_text || "心境安稳恬静");
  const stale = liveTimelineState ? st.stale_day : computeThreeDayOverview().today.isStaleDay;
  setText("t0TempNow", !stale && typeof st.temp_now === "number" ? `${st.temp_now}°C` : "—");
  setText("t0TempRange", !stale && typeof st.temp_low === "number" && typeof st.temp_high === "number"
    ? `${st.temp_low}°C ~ ${st.temp_high}°C` : "");
  setText("ovWeather", stale ? "世界日待刷新" : (st.weather || "—"));
  setText("t0WeatherPrecursor", stale ? "" : String(st.weather_precursor || ""));
  const forecast = document.getElementById("t0ForecastBox");
  if (forecast) {
    forecast.textContent = stale ? "" : (st.tomorrow_forecast?.display_text || "");
    forecast.style.display = forecast.textContent ? "block" : "none";
  }
}

function companionTimelineSlots(clock) {
  const context = companionDailyContext;
  const schedule = context?.schedule;
  if (!context || !context.timezone || !Array.isArray(schedule?.items)
      || !Number.isFinite(clock.actual_time_ms)) return [];
  const expiresAt = Date.parse(context.stale_after);
  if (!Number.isFinite(expiresAt) || clock.actual_time_ms >= expiresAt) return [];
  const planDate = Date.parse(`${schedule.plan_date}T00:00:00Z`);
  if (!Number.isFinite(planDate)) return [];
  let localDate, localMinutes;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: context.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(clock.actual_time_ms));
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    localDate = `${values.year}-${values.month}-${values.day}`;
    localMinutes = Number(values.hour) * 60 + Number(values.minute);
  } catch (_) {
    return [];
  }
  const localDateMs = Date.parse(`${localDate}T00:00:00Z`);
  if (localDate !== context.effective_date || !Number.isFinite(localDateMs)
      || !Number.isFinite(localMinutes)) return [];
  const now = (localDateMs - planDate) / 60000 + localMinutes;
  return schedule.items.filter(row => isPlainObj(row)
    && Number.isInteger(row.start_minute) && Number.isInteger(row.end_minute)
    && row.start_minute >= 0 && row.start_minute < row.end_minute && row.end_minute <= 4320).map(row => {
    const start = minuteLabel(row.start_minute), end = minuteLabel(row.end_minute);
    const status = String(row.status || "").trim().toLowerCase();
    let displayStatus;
    if (["cancelled", "canceled", "取消", "已取消"].includes(status)) displayStatus = "cancelled";
    else if (["deferred", "postponed", "顺延", "延期", "已顺延"].includes(status)) displayStatus = "deferred";
    else if (status === "overridden") displayStatus = "overridden";
    else if (["done", "completed"].includes(status) || now >= row.end_minute) displayStatus = "done";
    else displayStatus = now >= row.start_minute ? "active" : "plan";
    return {
      start, end, startOffset: row.start_minute, endOffset: row.end_minute,
      title: row.activity,
      area: row.location,
      desc: row.description,
      summary: row.summary,
      events: row.events,
      _status: displayStatus,
    };
  });
}

function appendTimelineText(parent, tag, className, value) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = value;
  parent.appendChild(element);
  return element;
}

function renderOverviewTimeline(clk = currentOverviewClock()) {
  const headEl = document.getElementById("t0TimelineHead");
  const listEl = document.getElementById("t0TimelineList");
  if (!headEl || !listEl) return;
  const viewport = document.getElementById("t0TimelineViewport");
  const toggle = document.getElementById("t0TimelineToggle");
  const previousTop = viewport?.scrollTop || 0;
  const st = liveTimelineState || worldState || {};
  const yesterday = t0ScheduleDay === "yesterday";
  const location = document.getElementById("hudLocSub");
  if (location) {
    const travel = st.travel || {};
    const { subj, baseName } = getSubjectDisplayInfo();
    const solo = (st.travel_subject || subj) === "character_solo";
    location.textContent = travel.status === "cruising"
      ? `${travel.from_city || "?"} ➔ ${travel.city || "?"}`
      : travel.city ? `${solo ? "当前位于" : "停靠在"} ${travel.city}` : baseName;
  }
  const companionSlots = companionTimelineSlots(clk);
  const stale = liveTimelineState?.stale_day ?? isLiveStateStale();
  const canViewCompanion = !stale && !yesterday && companionSlots.length > 0;
  const useCompanionSchedule = canViewCompanion && !preferWorldSchedule;
  const sourceButton = document.getElementById("t0ScheduleSourceButton");
  if (sourceButton) {
    sourceButton.hidden = !canViewCompanion;
    sourceButton.textContent = useCompanionSchedule ? "查看世界日程" : "查看陪伴日程";
    sourceButton.onclick = () => {
      preferWorldSchedule = useCompanionSchedule;
      renderOverviewTimeline();
    };
  }
  const integrationHint = document.getElementById("t0IntegrationHint");
  const mode = integrationStatus?.companions?.[0]?.mode;
  if (integrationHint) {
    integrationHint.hidden = !hostConnected;
    integrationHint.textContent = mode || "";
  }

  headEl.replaceChildren();
  listEl.replaceChildren();
  let slots = [];
  if (yesterday) {
    const history = Array.isArray(st.history_days) ? st.history_days.filter(isPlainObj) : [];
    const record = history[history.length - 1];
    const display = record?.date || clk.yesterday_display || "昨日";
    const ledger = record?.ledger_summary || st.yesterday_ledger_summary || "";
    appendTimelineText(headEl, "strong", "", `昨天详细行程 · ${display}`);
    if (ledger) appendTimelineText(headEl, "span", "tag ok-tag", `昨日一结：${ledger}`);
    if (Array.isArray(record?.daily_schedule) && record.daily_schedule.length) {
      slots = record.daily_schedule.filter(isPlainObj).map(slot => ({ ...slot, _status: "done" }));
    } else if (Array.isArray(record?.summary_beats)) {
      slots = record.summary_beats.filter(isPlainObj).map((beat, i) => ({
        start: minuteLabel((9 + i * 2) * 60), end: minuteLabel((11 + i * 2) * 60),
        area: beat.area, title: beat.event_type || "昨日片段", desc: beat.event_desc, _status: "done",
      }));
    }
  } else if (stale) {
    appendTimelineText(headEl, "strong", "", "世界日待刷新");
  } else if (useCompanionSchedule) {
    const planDate = companionDailyContext.schedule.plan_date;
    const display = planDate === clk.calendar_date ? (clk.calendar_display || planDate) : planDate;
    appendTimelineText(headEl, "strong", "", `陪伴详细行程 · ${display}`);
    appendTimelineText(headEl, "span", "tag", "陪伴联动日程");
    if (planDate !== companionDailyContext.effective_date) appendTimelineText(headEl, "span", "tag", "沿用昨日计划");
    slots = companionSlots;
  } else {
    appendTimelineText(headEl, "strong", "", `世界详细行程 · ${st.date || clk.display_date || "今日"}`);
    appendTimelineText(headEl, "span", "tag", st.schedule_source === "world_ai" ? "AI 细腻日程" : "规则模板日程");
    if (st.resource_stance?.currency_state === "low") appendTimelineText(headEl, "span", "tag warn-tag", "手头偏紧 · 倾向打工攒钱");
    if (st.resource_stance?.currency_state === "rich") appendTimelineText(headEl, "span", "tag", "预算宽裕 · 倾向逛街游玩");
    const nativeSlots = Array.isArray(st.daily_schedule) ? st.daily_schedule.filter(isPlainObj) : [];
    if (nativeSlots.length) {
      slots = nativeSlots.map(slot => {
        const start = slot.start || "08:00", end = slot.end || "22:00";
        const today = clk.calendar_date;
        const now = today && st.date ? `${today} ${clk.time_numeric}` : clk.time_numeric;
        const prefix = today && st.date ? `${st.date} ` : "";
        const _status = now >= prefix + end ? "done" : now >= prefix + start ? "active" : "plan";
        return { ...slot, _status };
      });
    } else if (Array.isArray(st.daily_beats)) {
      slots = st.daily_beats.filter(isPlainObj).map((beat, i) => ({
        start: minuteLabel((8 + i * 2) * 60 + 30), end: minuteLabel((10 + i * 2) * 60),
        area: beat.area, title: beat.event_type || "日常片段", desc: beat.event_desc, _status: i === 0 ? "active" : "plan",
      }));
    }
  }

  if (viewport && toggle) {
    const source = yesterday ? "yesterday" : useCompanionSchedule ? "companion" : "world";
    const sameSource = viewport.dataset.scheduleSource === source;
    viewport.dataset.scheduleSource = source;
    const current = slots.find(slot => slot._status === "active");
    const activeSlot = current ? JSON.stringify([current.start, current.end, current.title]) : "";
    if (!sameSource || viewport.dataset.activeSlot !== activeSlot) {
      viewport.dataset.followSlot = activeSlot ? "1" : "0";
    }
    viewport.dataset.activeSlot = activeSlot;
    const reveal = () => {
      if (!viewport.clientHeight || viewport.classList.contains("expanded")) return;
      const item = listEl.querySelector(".tl-item.active");
      if (!item) return;
      const frame = viewport.getBoundingClientRect();
      const bounds = item.getBoundingClientRect();
      if (bounds.top >= frame.top && bounds.bottom <= frame.bottom) return;
      viewport.scrollTo({
        top: viewport.scrollTop + bounds.top - frame.top - 8,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    };
    toggle.onclick = () => {
      const expanded = viewport.classList.toggle("expanded");
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.textContent = expanded ? "收起滚动" : "展开全部";
      if (!expanded) reveal();
    };
    requestAnimationFrame(() => {
      if (!viewport.clientHeight) return;
      toggle.hidden = !slots.length || (!viewport.classList.contains("expanded") && viewport.scrollHeight <= viewport.clientHeight);
      viewport.scrollTop = sameSource ? previousTop : 0;
      if (viewport.dataset.followSlot === "1") {
        viewport.dataset.followSlot = "0";
        reveal();
      }
    });
  }
  if (!slots.length) {
    appendTimelineText(listEl, "div", "hint", yesterday ? "昨日暂无详细时段记录。"
      : "今日日程待刷新后生成。");
    return;
  }
  const statusLabels = {
    done: ["tag ok-tag", "已完成"], active: ["tag", "● 进行中"], plan: ["hint", "计划中"],
    cancelled: ["hint", "已取消"], deferred: ["hint", "已顺延"], overridden: ["hint", "已覆盖"],
  };
  slots.forEach(slot => {
    const item = appendTimelineText(listEl, "div", `tl-item ${slot._status}`, "");
    const head = appendTimelineText(item, "div", "tl-head", "");
    const time = formatSlotTimeDisplay(String(slot.start || "09:00"), String(slot.end || "11:00"), clk.world_style, slot.startOffset, slot.endOffset);
    const timeEl = appendTimelineText(head, "span", "tl-time", slot.area ? `${time} · ` : time);
    if (slot.area) appendTimelineText(timeEl, "span", "hint", slot.area);
    const [badge, label] = statusLabels[slot._status];
    appendTimelineText(head, "span", badge, label);
    appendTimelineText(item, "div", "tl-title", slot.title || "日程安排");
    if (slot.desc) appendTimelineText(item, "div", "hint", slot.desc);
    if (slot.summary) appendTimelineText(item, "div", "hint", slot.summary);
    for (const event of Array.isArray(slot.events) ? slot.events : []) {
      appendTimelineText(item, "div", "hint", [event.window, event.event].filter(Boolean).join(" · "));
    }
  });
}

function renderIntegrationStatus(status, expired) {
  const el = document.getElementById("integrationStatusList");
  if (!el) return;
  const data = isPlainObj(status) ? status : {};
  const lines = [];
  if (data.living_world?.mode) {
    const mode = expired && data.living_world.published ? "世界共享快照待续租" : data.living_world.mode;
    lines.push(`${data.living_world.name || "给TA的世界"}：${mode}`);
  }
  const companions = Array.isArray(data.companions) ? data.companions : [];
  const memories = Array.isArray(data.memory) ? data.memory : [];
  if (companions.length) companions.forEach(item => {
    const mode = item.diagnostic ? [item.diagnostic, item.mode].filter(Boolean).join(" · ")
      : expired && item.snapshot_available !== false ? "陪伴快照已过期 · 使用世界包时钟与日程" : (item.mode || "已检测");
    lines.push(`🫂 ${item.name || "陪伴插件"}：${mode}`);
  });
  else lines.push(`🫂 ${hostConnected ? "宿主尚未返回陪伴桥接诊断" : "未连接宿主，无法检查陪伴桥接"}`);
  if (memories.length) memories.forEach(item => {
    const mode = isPlainObj(item.mode)
      ? [
          item.mode.state === "connected" && item.mode.interface_ready ? "已连接 · 建议接口就绪" : memoryBridgeLabels[item.mode.state] || (item.mode.bridge_enabled ? "可用" : "未启用"),
          item.mode.version_label || "",
          `记忆→世界开关${item.mode.consume_enabled ? "开启" : "关闭"}`,
          `世界→记忆开关${item.mode.publish_enabled ? "开启" : "关闭"}`,
          item.mode.directions?.memory_to_world ? "记忆→世界" : "",
          item.mode.directions?.world_to_memory ? "世界→记忆" : "",
        ].filter(Boolean).join(" · ")
      : item.mode || "已检测";
    lines.push(`🧠 ${item.name || "记忆插件"}：${mode}`);
  });
  else lines.push("🧠 未检测到记忆插件公开桥接");
  const text = lines.join("\n");
  if (el.textContent !== text) el.textContent = text;
  el.style.whiteSpace = "pre-line";
}

async function loadOverviewDesk(section, force = true) {
  if (!hostConnected) return;
  if (overviewDeskRequests[section] || (!force && overviewDeskData[section])) return;
  const marker = {};
  overviewDeskRequests[section] = marker;
  try {
    const data = extractPayload(await apiCall("GET", overviewDeskRoutes[section]));
    if (overviewDeskRequests[section] !== marker) return;
    if (!data) throw new Error("接口未返回有效数据");
    overviewDeskData[section] = data;
    if (section === "members") renderOverviewMembers();
    if (section === "relation") renderOverviewRelation(data);
    if (section === "ecosystem") renderOverviewEcosystem(data);
  } catch (err) {
    if (overviewDeskRequests[section] !== marker) return;
    if (force) showToast(err.message, "err");
    if (!overviewDeskData[section]) {
      const output = { members: "overviewMemberGrid", relation: "overviewRelationFields", ecosystem: "overviewEcoGrid" };
      document.getElementById(output[section]).textContent = "暂未读取到数据，可手动重试。";
    }
  } finally {
    if (overviewDeskRequests[section] === marker) delete overviewDeskRequests[section];
  }
}

function renderOverviewMembers(reset = false) {
  const data = overviewDeskData.members;
  if (!data) return;
  if (reset) overviewMemberLimit = overviewMemberInitial;
  const select = document.getElementById("overviewGroup");
  const group = select.value;
  const query = document.getElementById("overviewMemberSearch").value.trim().toLowerCase();
  const sort = document.getElementById("overviewMemberSort").value;
  select.replaceChildren(new Option("全部群聊", ""), ...data.groups.map(row =>
    new Option(row.group_name ? `${row.group_name}（${row.group_id}）` : row.group_id, row.group_id)));
  select.value = data.groups.some(row => row.group_id === group) ? group : "";
  overviewCompanionLinked = data.companion_linked === true;
  document.getElementById("overviewMemberAdd").hidden = overviewCompanionLinked;
  updateOverviewCompanionBanner();
  document.getElementById("overviewMemberCount").textContent = `共 ${data.members.length} 位 · ${data.groups.length} 个群`;
  overviewMemberMatches = data.members.map((row, index) => ({ row, index })).filter(({ row }) =>
    (!select.value || row.groups.some(item => item.group_id === select.value)) &&
    [row.nickname, row.last_nickname, row.user_id, row.bot_address_as, row.bound_role_name, row.world_note].some(text => String(text || "").toLowerCase().includes(query))
  ).sort((a, b) => b.row[sort] - a.row[sort] || b.row.last_seen_at - a.row.last_seen_at);
  overviewMembersRendered = 0;
  document.getElementById("overviewMemberGrid").replaceChildren();
  appendOverviewMembers();
}

function appendOverviewMembers() {
  const esc = window.escapeHtml;
  const grid = document.getElementById("overviewMemberGrid");
  const total = overviewMemberMatches.length;
  const end = Math.min(overviewMemberLimit, total);
  const more = document.getElementById("overviewMemberMore");
  more.hidden = end >= total;
  more.textContent = `展开更多（剩余 ${total - end} 位）`;
  document.getElementById("overviewMemberCollapse").hidden = end <= overviewMemberInitial;
  const batch = overviewMemberMatches.slice(overviewMembersRendered, end);
  grid.insertAdjacentHTML("beforeend", batch.map(({ row, index }) => {
    const dispName = row.nickname || row.last_nickname || `账号 ${row.user_id}`;
    const isLegacy = Boolean(row.legacy_unlinked || String(row.user_id || "").startsWith("legacy:"));
    const isRoleBound = row.identity_mode === "role_bound" && row.bound_role_name;
    const nickSub = row.last_nickname && row.last_nickname !== dispName ? ` · 最近名片：${row.last_nickname}` : "";
    return `
    <article class="overview-note" onclick="openOverviewMember(${index})">
      <div class="overview-member-heading"><strong>${esc(dispName)}</strong></div>
      <small>${isLegacy ? "未绑定 QQ 号（旧记录）" : `ID: ${esc(row.user_id)}`}${esc(nickSub)}</small>
      <div class="overview-tags">${row.groups.map(item => `<span>${esc(item.group_name || item.group_id)}</span>`).join("")}
        ${row.bot_address_as ? `<span class="overview-address">称呼：${esc(row.bot_address_as)}</span>` : ""}
        ${isRoleBound ? `<span class="overview-role-bound">绑定人物：${esc(row.bound_role_name)}</span>` : ""}
        ${isLegacy ? `<span class="overview-legacy">待补绑 ID</span>` : ""}
      </div>
      ${Object.entries(overviewMemberScores).filter(([field]) => row[field] != null).map(([field, label]) => `<label class="overview-score ${field}">${label}<meter min="0" max="100" value="${Number(row[field])}"></meter><span>${Number(row[field])}</span></label>`).join("")}
      ${row.remark ? `<p class="overview-remark" title="${esc(row.remark)}">${esc(row.remark)}</p>` : ""}
      <small>${row.last_seen_at > 0 ? esc(new Date(row.last_seen_at * 1000).toLocaleString()) : "最近互动未记录"}</small>
      <button type="button">✏️ 编辑</button>
    </article>`;
  }).join(""));
  batch.forEach(({ row }, offset) => {
    const ref = row.avatar_ref || (row.identity_mode === "role_bound" && row.bound_role_name
      ? studioPersonRef(row.bound_role_name) : "");
    if (!ref) return;
    const name = row.nickname || row.last_nickname || row.user_id;
    grid.children[overviewMembersRendered + offset].firstElementChild.prepend(studioPersonAvatar(name, ref));
  });
  if (!total) grid.innerHTML = '<p class="hint">没有匹配的群友。</p>';
  overviewMembersRendered = end;
}

function showMoreOverviewMembers() {
  overviewMemberLimit = Math.min(overviewMemberMatches.length, overviewMemberLimit + overviewMemberBatch);
  appendOverviewMembers();
}

function onOverviewIdentityModeChange(mode) {
  const wrap = document.getElementById("overviewMemberBoundRoleWrap");
  const sel = document.getElementById("overviewMemberBoundRoleSelect");
  const isRole = mode === "role_bound";
  if (wrap) wrap.hidden = !isRole;
  if (sel) sel.required = isRole;
}

function toggleOverviewDeleteConfirm(show) {
  const box = document.getElementById("overviewMemberDeleteConfirm");
  const delBtn = document.getElementById("overviewMemberDelete");
  const form = document.getElementById("overviewMemberForm");
  if (!box) return;
  box.hidden = !show;
  if (delBtn) delBtn.hidden = Boolean(show) || !form?.dataset.origUserId;
  if (show && form) {
    const uid = form.elements.user_id.value.trim() || form.dataset.origUserId || "";
    const txt = document.getElementById("overviewMemberDeleteText");
    if (txt) txt.textContent = form.dataset.companionLinked === "true"
      ? `确认清除「${uid}」的世界备注和人物绑定？`
      : `确认删除「${uid}」的群友档案？删除后将无法恢复。`;
  }
}

function confirmDeleteOverviewMember() {
  void saveOverviewMember(null, true);
}

function openOverviewMember(index) {
  if (!hostConnected) return showToast("请先连接宿主。", "info");
  const row = overviewDeskData.members?.members[index];
  if (index !== undefined && !row) return;
  const form = document.getElementById("overviewMemberForm");
  form.reset();
  const linked = overviewDeskData.members?.companion_linked === true;
  if (linked && !row) return;
  form.dataset.companionLinked = String(linked);
  for (const id of ["overviewMemberLocalBasics", "overviewMemberLocalNickname", "overviewMemberLocalGroups"]) {
    const section = document.getElementById(id);
    section.hidden = linked;
    for (const field of section.querySelectorAll("input, textarea")) field.disabled = linked;
  }
  const companion = document.getElementById("overviewMemberCompanion");
  companion.hidden = !linked;
  if (linked) {
    const facts = document.getElementById("overviewMemberCompanionFacts");
    facts.replaceChildren();
    const groups = row.groups.map(group => group.group_name ? `${group.group_name}（${group.group_id}）` : group.group_id);
    for (const [label, value] of [
      ["用户 ID（QQ 号）", row.user_id], ["最近群名片", row.last_nickname],
      ["所属群聊", groups.join("、")],
      ...Object.entries(overviewMemberScores).map(([field, label]) => [label, row[field]]),
      ["基础印象", row.companion_impression],
    ]) {
      appendTimelineText(facts, "dt", "", label);
      appendTimelineText(facts, "dd", "", String(value ?? "") || "暂无记录");
    }
  }
  const isLegacy = Boolean(row && (row.legacy_unlinked || String(row.user_id || "").startsWith("legacy:")));
  const values = {
    user_id: isLegacy ? "" : (row?.user_id || ""),
    last_nickname: row?.last_nickname || "",
    nickname: row?.nickname || "",
    bot_address_as: row?.bot_address_as || "",
    world_note: row?.world_note || "",
    identity_mode: row?.identity_mode === "role_bound" ? "role_bound" : "friend",
    bound_role_name: row?.bound_role_name || "",
    familiarity: row?.familiarity ?? 25,
    warmth: row?.warmth ?? 50,
    tease_guard: row?.tease_guard ?? 0
  };
  for (const field of ["user_id", "last_nickname", "nickname", "bot_address_as", "world_note", ...Object.keys(overviewMemberScores)]) {
    if (form.elements[field]) form.elements[field].value = values[field];
  }
  const roleNames = Array.from(new Set([
    ...((overviewDeskData.members?.roster_names) || []),
    ...((pack?.world_config?.roster || []).map(r => String(r?.name || "").trim()).filter(Boolean)),
    ...(values.bound_role_name ? [values.bound_role_name] : [])
  ]));
  const roleSel = document.getElementById("overviewMemberBoundRoleSelect");
  if (roleSel) {
    roleSel.replaceChildren(new Option("请选择人物池角色…", ""), ...roleNames.map(name => new Option(name, name)));
    roleSel.value = values.bound_role_name;
  }
  const modeSel = document.getElementById("overviewMemberIdentityMode");
  if (modeSel) modeSel.value = values.identity_mode;
  onOverviewIdentityModeChange(values.identity_mode);

  form.dataset.origUserId = row ? String(row.user_id || "") : "";
  form.elements.user_id.readOnly = Boolean(row && !isLegacy);
  const legacyTip = document.getElementById("overviewMemberLegacyTip");
  if (legacyTip) {
    legacyTip.hidden = linked || !isLegacy;
    legacyTip.textContent = isLegacy ? `检测到旧版未绑 ID 记录（原名：${row.nickname || row.last_nickname || "未知"}），请直接填入对方用户 ID（QQ 号）并保存完成强绑定。` : "";
  }
  form.elements.groups.value = (row?.groups || []).map(item => `${item.group_id} | ${item.group_name}`).join("\n");
  document.getElementById("overviewMemberDelete").textContent = linked ? "清除世界备注" : "删除记录";
  toggleOverviewDeleteConfirm(false);
  document.getElementById("overviewMemberTitle").textContent = row ? "编辑群友资料" : "新增群友";
  document.getElementById("overviewMemberError").textContent = "";
  document.getElementById("overviewMemberDeleteConfirm").querySelector(".danger").textContent =
    linked ? "确认清除" : "确认删除";
  form.closest("dialog").showModal();
}

async function saveOverviewMember(event, remove = false) {
  if (event && typeof event.preventDefault === "function") event.preventDefault();
  const form = document.getElementById("overviewMemberForm");
  if (form.dataset.saving) return;
  const body = Object.fromEntries(new FormData(form));
  const linked = form.dataset.companionLinked === "true";
  const origUid = String(form.dataset.origUserId || "").trim();
  const inputUid = String(body.user_id || "").trim();
  if (!remove && !linked && !inputUid) {
    document.getElementById("overviewMemberError").textContent = "请填写用户 ID（QQ 号）。";
    return;
  }
  if (!remove && body.identity_mode === "role_bound" && !String(body.bound_role_name || "").trim()) {
    document.getElementById("overviewMemberError").textContent = "选择「手动绑定为世界人物」时，请从人物池选择对应角色。";
    return;
  }
  delete body.last_nickname;
  body.companion_linked = linked;
  body.action = remove ? (linked ? "clear_world" : "delete") : origUid ? "edit" : "add";
  if (origUid) {
    body.user_id = origUid;
    if (!linked && !remove && inputUid && inputUid !== origUid) body.new_user_id = inputUid;
  } else {
    body.user_id = inputUid;
  }
  if (!linked) {
    for (const field of Object.keys(overviewMemberScores)) body[field] = Number(body[field]);
    body.groups = String(body.groups || "").split(/\r?\n/).filter(line => line.trim()).map(line => {
      const [group, ...name] = line.split("|");
      return { group_id: group.trim(), group_name: name.join("|").trim() };
    });
  }
  form.dataset.saving = "1";
  const buttons = form.querySelectorAll("button");
  buttons.forEach(button => { button.disabled = true; });
  try {
    const data = extractPayload(await apiCall("POST", overviewDeskRoutes.members, body));
    if (!data) throw new Error("接口未返回保存结果");
    delete overviewDeskRequests.members;
    overviewDeskData.members = data;
    renderOverviewMembers();
    form.closest("dialog").close();
    showToast(remove ? (linked ? "世界备注已清除" : "群友资料已删除") : "群友资料已保存", "ok");
  } catch (err) {
    document.getElementById("overviewMemberError").textContent = err.message;
  } finally {
    delete form.dataset.saving;
    buttons.forEach(button => { button.disabled = false; });
  }
}

function renderOverviewRelation(data) {
  const fields = { ...data.primary, ...data.mood };
  document.getElementById("overviewRelationFields").innerHTML = Object.entries(overviewRelationScores).map(([field, name]) =>
    `<label>${name}<input type="number" name="${field}" value="${Number(fields[field])}" required min="0" max="100" /></label>`
  ).join("");
  document.querySelector('#overviewRelationForm button[type="submit"]').disabled = false;
}

async function saveOverviewRelation(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled || form.dataset.saving) return;
  form.dataset.saving = "1";
  button.disabled = true;
  try {
    const baseline = { ...overviewDeskData.relation.primary, ...overviewDeskData.relation.mood };
    const body = Object.fromEntries(Array.from(new FormData(form), ([field, val]) => [field, Number(val)])
      .filter(([field, val]) => Number(val) !== baseline[field]));
    const data = extractPayload(await apiCall("POST", overviewDeskRoutes.relation, body));
    if (!data) throw new Error("接口未返回保存结果");
    delete overviewDeskRequests.relation;
    overviewDeskData.relation = data;
    Object.assign(dynamicState, data.mood);
    uiExtras.primary_relationship = { ...uiExtras.primary_relationship, ...data.primary };
    renderOverviewRelation(data);
    renderOverview();
    showToast("关系与心境已保存", "ok");
  } catch (err) { showToast(err.message, "err"); }
  finally { delete form.dataset.saving; button.disabled = false; }
}

async function saveOverviewTone(button) {
  if (!hostConnected || !editorBasePackVersion) return showToast("请先同步宿主世界包。", "info");
  if (writeOpInFlight) return showToast("请等待当前操作完成。", "info");
  const splits = Object.fromEntries(Object.keys(overviewToneFields).map(field => [field, pack.persona_splits[field] || ""]));
  const stateStamp = ++stateMutSeq;
  ++bootstrapInvalidateSeq;
  ++inFlightMutations;
  setWriteBusy(true);
  button.disabled = true;
  try {
    const response = await apiCall("POST", "pack/save", { persona_splits: splits, expected_pack_version: editorBasePackVersion });
    const data = extractPayload(response);
    if (!data) throw new Error("接口未返回保存结果");
    applyBootstrapPayload(data, { updateApplied: true, updateEditorBaseVersion: true, applyLiveState: stateStamp === stateMutSeq });
    showToast("分场景语气已保存", "ok");
  } catch (err) { showToast(err.message, "err"); }
  finally { ++bootstrapInvalidateSeq; --inFlightMutations; button.disabled = false; setWriteBusy(false); }
}

function renderOverviewEcosystem(data) {
  const esc = window.escapeHtml;
  const names = memoryBridgeLabels;
  const on = value => value ? "开启" : "关闭";
  const cards = [
    [data.world, "🌍 给 TA 的世界", `${data.world.name || "世界包"} · ${data.world.location || "位置待更新"}`, `世界日 ${data.world.day || "待更新"} · 主机${names[data.world.state]}`, [["进入大地图", 1], ["进入住所", 2]]],
    [data.companion, data.companion.generation === "7.x" ? "💜 陪伴小屋 · 7.x" : "💜 我会永远陪着你 · 陪伴 1.1", `只读世界背景发布 ${on(data.companion.bridge)} · 今日联动 ${on(data.companion.sync)}`, [data.companion.diagnostic, data.companion.mode].filter(Boolean).join(" · "), [["桥接设置", 6, "companion_bridge"]]],
    [data.memory, "🧠 我会牢牢记住你 · MemoryCompanion", `记忆建议接口 ${on(data.memory.bridge_enabled)}`, `记忆 → 世界 ${on(data.memory.directions.memory_to_world)} · 世界 → 记忆 ${on(data.memory.directions.world_to_memory)}`, [["记忆接口", 6, "memory_suggestions"]]],
    [data.open, "🧊 开放世界联动总线 v1", `indoor_zones · ${data.open.zones} 个区域`, data.open.coordinates ? "主角实时坐标可用" : "当前无对外坐标", [["开放接口", 6, "open_world_bridge"]]],
    [data.ai, "✨ 工坊 AI 润色引擎", data.ai.selected || "跟随默认模型", data.ai.resolved ? `当前 Provider ID：${data.ai.resolved}` : "尚无可用模型", [["切换模型", 6, "studio_ai"]]],
  ];
  const count = cards.filter(([item]) => ["connected", "enabled"].includes(item.state)).length;
  document.getElementById("overviewEcoCount").textContent = `已连接 ${count} / 5 项`;
  const grid = document.getElementById("overviewEcoGrid");
  grid.innerHTML = cards.map(([item, title, first, second, actions], index) => `
    <article class="overview-note">
      <small class="overview-light ${esc(item.state)}">${esc(names[item.state])}</small>
      <strong>${esc(title)}</strong><span>${esc(first)}</span><small>${esc(second)}</small>
      <div class="toolbar">${actions.map(([label], position) => `<button type="button" data-card="${index}" data-action="${position}">${label}</button>`).join("")}</div>
    </article>`).join("");
  grid.querySelectorAll("button").forEach(button => { button.onclick = () => {
    const [, tab, section] = cards[Number(button.dataset.card)][4][Number(button.dataset.action)];
    switchTab(tab);
    if (section) openConfigSection(section);
  }; });
}

function renderOverview() {
  renderStatusSlotsBar();
  for (const [field, ids] of Object.entries(overviewToneFields)) {
    const input = document.getElementById(ids[0]);
    if (input && input !== document.activeElement) input.value = pack.persona_splits[field] || "";
  }
  if (hostConnected) {
    for (const section of Object.keys(overviewDeskRoutes)) void loadOverviewDesk(section, false);
  } else {
    document.getElementById("overviewMemberGrid").textContent = "连接宿主后可管理群友。";
    document.getElementById("overviewEcoGrid").textContent = "连接宿主后可检测联动状态。";
  }

  const st = worldState || {};
  const tr = isPlainObj(st.travel) ? st.travel : {};
  const meals = isPlainObj(st.meals) ? st.meals : {};
  const appliedMeta = getAppliedPackMeta();
  const packName = appliedMeta.name || "内置模板";
  const { subj: appliedSubj, baseName, charName } = getSubjectDisplayInfo();
  const subj = (st.travel_subject === "character_solo" || st.travel_subject === "mobile_base") ? st.travel_subject : appliedSubj;
  const three = computeThreeDayOverview();
  const isStaleDay = Boolean(three.today && three.today.isStaleDay);

  // 左栏 HUD：立绘/剪影、名字、精力、着装小物、5维心境、核心羁绊、低调节律感受
  const pStage = document.getElementById("hudPortraitStage");
  const silSvg = document.getElementById("hudSilhouetteSvg");
  if (pStage) {
    const oldImg = pStage.querySelector("img.portrait-custom-img");
    const ref = studioImageRef("character_portrait_ref");
    if (ref && oldImg?.dataset.assetRef !== ref) {
      if (oldImg) oldImg.remove();
      if (silSvg) silSvg.style.display = "";
    const img = document.createElement("img");
    img.className = "portrait-custom-img";
    img.decoding = "async";
    img.fetchPriority = "high";
      img.alt = "";
      img.style.display = "none";
      img.onload = () => {
        if (img.parentNode !== pStage) return;
        img.style.display = "";
        if (silSvg) silSvg.style.display = "none";
      };
      img.onerror = () => {
        if (img.src && studioAssetResolved.get(ref) === img.src) {
          studioAssetResolved.delete(ref);
          studioAssetCache.delete(ref);
          URL.revokeObjectURL(img.src);
        }
        img.remove();
      };
      pStage.appendChild(img);
      img.dataset.assetRef = ref;
      studioImageSrc(ref).then(src => {
        if (src && img.parentNode === pStage) img.src = src;
        else img.remove();
      }).catch(() => img.remove());
    } else if (!ref) {
      if (oldImg) oldImg.remove();
      if (silSvg) silSvg.style.display = "";
    }
  }
  const hudNm = document.getElementById("hudCharName");
  if (hudNm) hudNm.textContent = charName || baseName || "TA";
  const carryEl = document.getElementById("hudCarryLine");
  if (carryEl) carryEl.textContent = `🎒 随身小物：${st.carry_item || "轻装出行"}`;

  const moodBarsEl = document.getElementById("hudMoodBars");
  if (moodBarsEl) {
    const ds = isPlainObj(dynamicState) ? dynamicState : {};
    const dims = [
      ["社交电量", safeInt(ds.social_battery, 68, 0, 100), "mood"],
      ["俏皮心境", safeInt(ds.playfulness, 62, 0, 100), "mood"],
      ["亲密依恋", safeInt(ds.attachment_tension, 38, 0, 100), "warm"],
      ["专注度", safeInt(ds.leader_focus, 60, 0, 100), ""],
      ["探索欲", safeInt(ds.exploration_urge, 55, 0, 100), ""]
    ];
    moodBarsEl.innerHTML = dims.map(([k, v, cls]) =>
      `<div class="hud-bar-row"><div class="hud-bar-label"><span>${k}</span><span>${v}</span></div><div class="hud-bar-track"><div class="hud-bar-fill ${cls}" style="width:${v}%;"></div></div></div>`
    ).join("");
  }

  const affEl = document.getElementById("hudAffGrid");
  if (affEl) {
    const pr = isPlainObj(uiExtras.primary_relationship) ? uiExtras.primary_relationship : {};
    affEl.innerHTML = [
      ["信赖", pr.trust ?? 82], ["安心", pr.security ?? 78], ["亲近", pr.softness ?? 70], ["小别扭", pr.pout ?? 10]
    ].map(([k, v]) => `<div class="hud-aff-chip"><div class="k">${k}</div><div class="v">${v}</div></div>`).join("");
  }


  // 中栏概况条 + 三日简介卡
  const ovDate = document.getElementById("ovDatePack");
  if (ovDate) {
    const modeTxt = (st.travel_mode || appliedMeta.travel_mode) === "local_daily" ? "当日往返日常" : "跨城长途旅途";
    ovDate.textContent = `${packName} · ${modeTxt}`;
  }
  const ovTravel = document.getElementById("ovTravel");
  if (ovTravel) {
    if (isStaleDay) ovTravel.textContent = "今日日程尚未刷新，等待自动更新";
    else if (tr.status === "cruising") {
      const who = subj === "character_solo" ? (charName || "出行中") : baseName;
      ovTravel.textContent = `${who} 行进中：${tr.from_city || "?"} ➔ ${tr.city || "?"} · 第 ${tr.day || 1}/${tr.total_days || 1} 天`;
    } else if (tr.city) {
      const locHead = formatLocationPhrase(subj, baseName, charName, tr.city);
      const nxtTxt = tr.planned_next_city ? ` · 下一站：${tr.planned_next_city}` : "";
      ovTravel.textContent = `${locHead} · 第 ${tr.day || 1}/${tr.total_days || 1} 天${nxtTxt}`;
    } else {
      ovTravel.textContent = `${baseName}日常`;
    }
  }

  renderOverviewDayCards();
  renderOverviewClockAndTimeline();
  const ovMeals = document.getElementById("ovMeals");
  if (ovMeals) {
    if (isStaleDay) ovMeals.textContent = "今日三餐待刷新";
    else {
      const fest = st.festival && st.festival.name ? ` · ${st.festival.name}` : "";
      ovMeals.replaceChildren();
      [["早", meals.breakfast || "-"], ["午", meals.lunch || "-"], ["晚", meals.dinner || "-"]].forEach(([label, value]) => {
        const row = document.createElement("div");
        row.className = "lw-meal-row";
        const badge = document.createElement("span");
        badge.className = "lw-meal-badge";
        badge.textContent = label;
        const text = document.createElement("span");
        text.textContent = value;
        row.append(badge, text);
        ovMeals.appendChild(row);
      });
      if (fest) {
        const note = document.createElement("span");
        note.className = "lw-meal-festival";
        note.textContent = fest;
        ovMeals.appendChild(note);
      }
    }
  }
  const awayTitle = document.getElementById("ovAwayTitle");
  if (awayTitle) awayTitle.textContent = `同伴${(pack.pack_meta && pack.pack_meta.away_verb) || awayVerb || "外出"}轨迹`;
  if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.renderAwayTracks === "function") {
    window.LivingWorldTransportUI.renderAwayTracks(st, isStaleDay);
  }

  renderNextDestControls();

}

function renderOverviewDayCards() {
  const st = liveTimelineState || worldState || {};
  const three = computeThreeDayOverview();
  const clk = currentOverviewClock();
  const travel = document.getElementById("ovTravel");
  if (travel && liveTimelineState) {
    travel.textContent = three.today.isStaleDay ? "世界日待刷新" : three.today.travelText;
  }
  const yDate = document.getElementById("ovYesterdayDate"), yTr = document.getElementById("ovYesterdayTravel"), yWt = document.getElementById("ovYesterdayWeather");
  if (yDate) yDate.textContent = clk.yesterday_display || three.yesterday.date || "昨日";
  if (yTr) yTr.textContent = three.yesterday.travelText || "暂无记录";
  if (yWt) yWt.textContent = !three.today.isStaleDay && st.yesterday_ledger_summary ? `昨日一结：${st.yesterday_ledger_summary}` : (three.yesterday.weather || "");
  renderDayActivitiesList("ovYesterdayActivities", three.yesterday.activities, three.yesterday.hasRecord ? "" : "暂无昨日摘要");

  const tDate = document.getElementById("ovTodayDate"), tTr = document.getElementById("ovTodayTravel"), tNote = document.getElementById("ovTodaySubjectNote");
  if (tDate) tDate.textContent = clk.display_date || three.today.date || "今日";
  if (tTr) tTr.textContent = three.today.travelText || "-";
  if (tNote) tNote.textContent = three.today.isStaleDay ? "世界日待刷新" : (three.today.subjectNote || "");
  renderDayActivitiesList("ovTodayActivities", three.today.activities.slice(0, 2), "");

  const tmDate = document.getElementById("ovTomorrowDate"), tmTr = document.getElementById("ovTomorrowTravel"), tmNote = document.getElementById("ovTomorrowNote");
  if (tmDate) tmDate.textContent = clk.tomorrow_display || three.tomorrow.date || "明日";
  if (tmTr) tmTr.textContent = three.tomorrow.travelText || "-";
  if (tmNote) tmNote.textContent = "具体时段安排将于明日刷新后生成";
}

function changeOverviewCast(value) {
  if (!["10", "20", "50", "100", "all"].includes(value)) return;
  overviewCastSize = value;
  studioSafeStorageSet("lw_overview_cast", String(overviewCastSize));
  renderStudioPeopleList();
}

function renderStudioPeopleList() {
  const locEl = document.getElementById("charLocList"), locCnt = document.getElementById("ovCharCount");
  const isStaleDay = liveTimelineState?.stale_day ?? isLiveStateStale();
  const all = studioPeople();
  const locs = overviewCastSize === "all" ? all : all.slice(0, Number(overviewCastSize));
  const control = document.getElementById("overviewCastSize");
  if (control) control.value = overviewCastSize;
  const roster = new Map((pack.world_config.roster || []).map(row => [row.name, row]));
  const stamp = JSON.stringify([isStaleDay, all.length, locs.map(item => [item.name, item.city, item.spot, item.activity, studioPersonRef(item.name),
    ...rosterTraitFields.map(([field]) => roster.get(item.name)?.[field])]), hostConnected]);
  if (locEl?.dataset.peopleStamp === stamp) return;
  if (locCnt) locCnt.textContent = isStaleDay ? "待刷新" : `${all.length} 位`;
  if (locEl) {
    locEl.dataset.peopleStamp = stamp;
    locEl.innerHTML = "";
    if (!locs.length) {
      const h = document.createElement("div"); h.className = "hint"; h.textContent = isStaleDay ? "今日人物位置待刷新。" : "今日暂未安排熟人露面。"; locEl.appendChild(h);
    } else {
      locs.forEach(item => {
        const div = document.createElement("div"); div.className = "list-item";
        const head = document.createElement("div"); head.className = "list-head";
        const nm = document.createElement("span"); nm.className = "studio-person-name"; nm.textContent = item.name;
        nm.prepend(studioPersonAvatar(item.name, studioPersonRef(item.name)));
        head.append(nm);
        const sub = document.createElement("div"); sub.className = "hint";
        sub.textContent = [item.current?.location || [item.city, item.spot].filter(Boolean).join(" · "), item.activity].filter(Boolean).join(" · ") || "—";
        const person = roster.get(item.name);
        const traits = person && renderRosterTraits(person, true);
        if (traits) sub.append(traits);
        div.appendChild(head); div.appendChild(sub); locEl.appendChild(div);
      });
    }
  }

}

function renderNextDestControls() {
  const citySel = document.getElementById("destCitySelect");
  const modeSel = document.getElementById("destModeSelect");
  const reasonEl = document.getElementById("destReasonInput");
  const hintEl = document.getElementById("destLockHint");
  const lockBtn = document.querySelector("#nextDestCard button[onclick*='lockNextDestination']");
  if (!citySel && !modeSel) return;

  const cities = getAppliedCities();
  const modes = getAppliedTransportModes();
  const meta = getAppliedPackMeta();
  const tr = isPlainObj(worldState && worldState.travel) ? worldState.travel : {};
  const plannedNext = String(tr.planned_next_city || "").trim();
  const plannedTarget = String(tr.final_destination || tr.planned_next_city || "").trim();
  const plannedModeId = String(tr.planned_mode_id || "").trim();
  const plannedModeName = String(tr.planned_mode_name || "").trim();

  const configFlags = lastDiagnosticsSnapshot?.config_flags;
  const travelEnabled = safeBool(configFlags?.dynamic_travel ?? pluginConfig.travel_and_ecology?.enable_dynamic_travel, true);
  const travelMode = configFlags?.travel_mode || worldState.travel_mode || meta.travel_mode;
  const isCruise = travelMode === "cruise";
  const travelStatus = String(tr.status || "").trim();
  const isCruising = travelStatus === "cruising";
  const isDocked = travelStatus === "docked" && Boolean(tr.city);
  const canLock = hostConnected && travelEnabled && isCruise && isDocked && cities.length > 1;

  if (citySel) {
    const prevVal = citySel.value;
    const prevSynced = citySel.dataset.syncedTarget || "";
    const targetChanged = plannedTarget !== prevSynced;
    citySel.innerHTML = "";
    if (!cities.length) {
      const o = document.createElement("option");
      o.value = "";
      o.textContent = "暂无可选城市";
      citySel.appendChild(o);
    } else {
      cities.forEach(c => {
        const o = document.createElement("option");
        o.value = c.name;
        o.textContent = c.name === plannedTarget ? `${c.name} · 已锁定` : c.name;
        citySel.appendChild(o);
      });
      if (!targetChanged && prevVal && cities.some(c => c.name === prevVal)) {
        citySel.value = prevVal;
      } else if (plannedTarget && cities.some(c => c.name === plannedTarget)) {
        citySel.value = plannedTarget;
      } else {
        const other = cities.find(c => c.name !== tr.city);
        citySel.value = other ? other.name : cities[0].name;
      }
    }
    citySel.dataset.syncedTarget = plannedTarget;
    citySel.disabled = !canLock;
  }

  if (modeSel) {
    const prevMode = modeSel.value;
    const prevSyncedMode = modeSel.dataset.syncedMode || "";
    const modeChanged = plannedModeId !== prevSyncedMode;
    modeSel.innerHTML = "";
    const autoOpt = document.createElement("option");
    autoOpt.value = "";
    autoOpt.textContent = "自动择路";
    modeSel.appendChild(autoOpt);

    const validModeIds = new Set([""]);
    modes.forEach(m => {
      if (!m || !m.id) return;
      validModeIds.add(String(m.id));
      const o = document.createElement("option");
      o.value = String(m.id);
      o.textContent = m.name || String(m.id);
      modeSel.appendChild(o);
    });
    if (plannedModeId && !validModeIds.has(plannedModeId)) {
      validModeIds.add(plannedModeId);
      const o = document.createElement("option");
      o.value = plannedModeId;
      o.textContent = plannedModeName || plannedModeId;
      modeSel.appendChild(o);
    }

    if (!modeChanged && validModeIds.has(prevMode)) {
      modeSel.value = prevMode;
    } else if (plannedModeId && validModeIds.has(plannedModeId)) {
      modeSel.value = plannedModeId;
    } else {
      modeSel.value = "";
    }
    modeSel.dataset.syncedMode = plannedModeId;
    modeSel.disabled = !canLock;
  }

  if (reasonEl) {
    reasonEl.disabled = !canLock;
  }
  if (lockBtn) {
    lockBtn.dataset.lockBlocked = canLock ? "" : "1";
    lockBtn.disabled = writeOpInFlight || !canLock;
  }

  if (hintEl) {
    if (!hostConnected) {
      hintEl.textContent = "离线预览无法锁定行程，请在 AstrBot 后台打开工坊。";
    } else if (!travelEnabled) {
      hintEl.textContent = "当前全局配置未开启动态行程，开启后可锁定下一站。";
    } else if (!isCruise) {
      hintEl.textContent = "当前为当日往返日常模式；切换为跨城长途旅途后可锁定下一站。";
    } else if (cities.length < 2) {
      hintEl.textContent = "至少需要 2 座城市才可锁定下一站。";
    } else if (isCruising) {
      const finNote = plannedTarget && plannedTarget !== tr.city ? `（最终目标：${plannedTarget}）` : "";
      hintEl.textContent = `当前正在前往 ${tr.city || "下一站"} 的途中${finNote}，请在抵达停靠后再商定下一站。`;
    } else if (!isDocked) {
      hintEl.textContent = "当前尚未处于停靠状态，待停靠后可锁定下一站。";
    } else if (plannedTarget) {
      const viaNote = plannedNext && plannedNext !== plannedTarget ? ` · 首站经由 ${plannedNext}` : "";
      const modeNote = plannedModeName || plannedModeId ? ` · 首段方式：${plannedModeName || plannedModeId}` : "";
      hintEl.textContent = `当前已锁定目标：${plannedTarget}${viaNote}${modeNote}（停靠期间可更换）。`;
    } else {
      hintEl.textContent = "设定后将在下次启程时优先前往目标城市。";
    }
  }
}

function renderSandboxDiagnostic(diag) {
  const box = document.getElementById("testDiagBox");
  if (!box) return;
  box.innerHTML = "";
  if (!isPlainObj(diag)) return;
  const b = isPlainObj(diag.budget) ? diag.budget : {};
  const bar = document.createElement("div"); bar.className = "diag-summary-bar";
  [
    [`只读模拟 #${diag.simulated_turn || 1}`, "tag"],
    [`总预算 ${b.total_max_chars || 0} 字`, "tag"],
    [`真实世界预留 ${b.core_eco_reserved_chars || 0} 字`, "tag city"],
    [`动态预算 ${b.lore_dynamic_used_chars || 0}/${b.lore_dynamic_budget_chars || 0} 字`, "tag"],
    [`常驻注入 ${b.selected_resident_count || 0}`, "tag ok-tag"],
    [`动态注入 ${b.selected_dynamic_count || 0}/${b.max_dynamic_entries || 0}`, "tag ok-tag"]
  ].forEach(([txt, cls]) => { const sp = document.createElement("span"); sp.className = cls; sp.textContent = txt; bar.appendChild(sp); });
  box.appendChild(bar);

  const injected = Array.isArray(diag.injected) ? diag.injected : [];
  if (injected.length) {
    const h = document.createElement("div"); h.className = "diag-section-title"; h.textContent = `模拟将注入条目（${injected.length} 条）`; box.appendChild(h);
    injected.forEach(it => {
      const card = document.createElement("div"); card.className = "diag-card injected";
      const head = document.createElement("div"); head.className = "list-head";
      const t = document.createElement("span"); t.textContent = `[${it.kind === "resident" ? "常驻" : "动态"}] ${it.name || "-"} (P:${it.priority ?? 50} · ${it.chars || 0}字)`;
      const tag = document.createElement("span"); tag.className = "tag ok-tag"; tag.textContent = `${it.activation_mode || "hit"} · ${it.hit_source || "-"}`;
      head.appendChild(t); head.appendChild(tag); card.appendChild(head);
      const meta = document.createElement("div"); meta.className = "diag-meta";
      const kw = (Array.isArray(it.matched_keywords) && it.matched_keywords.length) ? `命中词：${it.matched_keywords.join("、")} ｜ ` : "";
      meta.textContent = `${kw}范围：${it.scope_summary || "全局"} ｜ ID：${it.id || "-"}`; card.appendChild(meta);
      if (Array.isArray(it.warnings) && it.warnings.length) { const w = document.createElement("div"); w.className = "preview-warnings"; w.textContent = it.warnings.join("；"); card.appendChild(w); }
      box.appendChild(card);
    });
  }

  const missed = Array.isArray(diag.not_injected) ? diag.not_injected : [];
  const stageLabels = { disabled: "已禁用", scope: "范围不符", unverified_global: "历史全局已隔离", cooldown: "冷却中", keyword: "未命中/次级词不符", probability: "概率未过", budget: "超字数预算", max_entries: "超条数上限", duplicate_in_sys: "系统已含", error: "条目异常" };
  const notable = missed.filter(it => isPlainObj(it) && (it.stage !== "keyword" || (Array.isArray(it.matched_keywords) && it.matched_keywords.length) || (Array.isArray(it.warnings) && it.warnings.length)));
  if (notable.length) {
    const h2 = document.createElement("div"); h2.className = "diag-section-title"; h2.textContent = `未注入原因明细（重点 ${notable.length} 条 / 其余未命中 ${Math.max(0, missed.length - notable.length)} 条）`; box.appendChild(h2);
    notable.slice(0, 20).forEach(it => {
      const card = document.createElement("div"); card.className = "diag-card missed";
      const head = document.createElement("div"); head.className = "list-head";
      const t = document.createElement("span"); t.textContent = `${it.name || "-"} (P:${it.priority ?? 50})`;
      const tag = document.createElement("span"); tag.className = it.stage === "error" ? "tag skip" : "tag draft"; tag.textContent = stageLabels[it.stage] || String(it.stage || "未注入");
      head.appendChild(t); head.appendChild(tag); card.appendChild(head);
      const meta = document.createElement("div"); meta.className = "diag-meta";
      const kw = (Array.isArray(it.matched_keywords) && it.matched_keywords.length) ? `命中词：${it.matched_keywords.join("、")} ｜ ` : "";
      meta.textContent = `${kw}原因：${it.reason || "-"} ｜ 范围：${it.scope_summary || "全局"}`; card.appendChild(meta);
      if (Array.isArray(it.warnings) && it.warnings.length) { const w = document.createElement("div"); w.className = "preview-warnings"; w.textContent = it.warnings.join("；"); card.appendChild(w); }
      box.appendChild(card);
    });
  }
}

async function runSandboxTest() {
  const text = (document.getElementById("testText")?.value || "").trim();
  if (!text) return showToast("请输入测试文本。", "err");
  try {
    const res = await apiCall("POST", "action/test_match", {
      text,
      history_text: (document.getElementById("testHistoryText")?.value || "").trim(),
      user_id: (document.getElementById("testUserId")?.value || "").trim(),
      group_id: (document.getElementById("testGroupId")?.value || "").trim(),
      session_id: (document.getElementById("testSessionId")?.value || "").trim(),
      is_group: Boolean(document.getElementById("testIsGroup")?.checked)
    });
    const diag = extractPayload(res);
    if (isPlainObj(diag)) renderSandboxDiagnostic(diag);
    const box = document.getElementById("testResult");
    if (box) box.textContent = res.result || (diag && diag.text_report) || "（无输出）";
  } catch (err) { showToast(err.message || String(err), "err"); }
}

function renderStudioModelOptions(control, selected) {
  const fill = models => {
    const options = [new Option("跟随默认模型", ""), ...models.map(id => new Option(id, id))];
    if (selected && !models.includes(selected)) options.push(new Option(`${selected}（未列出）`, selected));
    control.replaceChildren(...options);
    control.value = selected;
  };
  fill([]);
  control.disabled = true;
  if (!hostConnected) return;
  const load = () => {
    studioModelsRequest ||= apiCall("GET", "studio/models").then(response => {
      const models = (extractPayload(response) || response).models;
      if (!Array.isArray(models)) throw new Error("宿主返回的模型列表格式异常。");
      return models;
    })
      .finally(() => { studioModelsRequest = null; });
    studioModelsRequest.then(models => {
      fill(models);
      control.disabled = false;
      control.title = "";
    }).catch(err => {
      control.disabled = false;
      control.title = `模型列表读取失败（Provider ID：${selected || "跟随默认"}）：${err.message || err}`;
      if (control.isConnected && control.closest(".panel.active")) showToast(control.title, "err");
    });
  };
  load();
}

function updateOverviewCompanionBanner() {
  const banner = document.getElementById("overviewCompanionBanner");
  if (banner) banner.hidden = !overviewCompanionLinked;
}

const configDirectory = new Map([
  ["general", ["基础与核心用户", "settings"]],
  ["studio_ai", ["AI 润色与向导", "wand-2"]],
  ["open_world_bridge", ["开放世界联动", "globe"]],
  ["custom_world_panel", ["快捷地图住所", "map-pin"]],
  ["companion_bridge", ["陪伴同步", "users"]],
  ["memory_suggestions", ["记忆建议", "sparkles"]],
  ["travel_and_ecology", ["航线气候生态", "cloud-sun"]],
  ["relationship_engine", ["多维动态关系", "layers"]],
  ["lorebook_engine", ["扩展世界书", "book-open"]],
  ["persona_guards", ["人设场景防崩", "lock"]],
  ["config-diagnostics", ["诊断与备份", "shield-check"]]
]);
let selectedConfigSection = "general";
let configModules = [];

function buildConfigDirectory() {
  const root = document.querySelector(".lw-tab-config");
  const nav = root.querySelector(".cfg-directory nav");
  configModules = Array.from(root.querySelectorAll(".config-fold"), panel => {
    const section = panel.id.replace(/^config-section-/, "");
    const heading = panel.querySelector("summary");
    const [title, icon] = configDirectory.get(section) || [heading.textContent, "settings"];
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-controls", panel.id);
    button.innerHTML = window.lwIcon(icon, { size: 16 });
    appendTimelineText(button, "span", "", title);
    button.onclick = () => openConfigSection(section);
    if (!heading.querySelector("small")) {
      heading.insertAdjacentHTML("afterbegin", window.lwIcon(icon, { size: 22 }));
      const count = panel.querySelectorAll("[data-cfg-sec]").length;
      appendTimelineText(heading, "small", "", count ? `${count} 项参数` : "工具");
      heading.onclick = event => event.preventDefault();
    }
    return { section, panel, button, title };
  });
  nav.replaceChildren(...configModules.map(entry => entry.button));
  filterConfigModules();
}

function filterConfigModules() {
  const root = document.querySelector(".lw-tab-config");
  const query = root.querySelector(".cfg-search input").value.trim().toLowerCase();
  let matches = 0;
  const current = configModules.find(entry => entry.section === selectedConfigSection) || configModules[0];
  for (const entry of configModules) {
    const { panel, button, title } = entry;
    // 只匹配可读文案，跳过下拉选项、实时状态和编辑值。
    const hit = !query || title.toLowerCase().includes(query) || Array.from(
      panel.querySelectorAll("summary, label, label > span, .hint:not([role]), button")
    ).some(node => Array.from(node.childNodes).some(child =>
      child.nodeType === 3 && child.textContent.toLowerCase().includes(query)));
    if (hit) matches++;
    button.hidden = !hit;
    button.classList.toggle("cfg-hit", !!query && hit);
    button.setAttribute("aria-current", String(entry === current));
    panel.hidden = query ? !hit : entry !== current;
    if (!panel.hidden) {
      panel.open = true;
      const advanced = panel.querySelector("details");
      if (advanced) advanced.open = true;
    }
  }
  root.querySelector(".cfg-caption span").textContent = `全部配置模块 (${query ? matches + "/" : ""}${configModules.length})`;
  root.querySelector(".cfg-empty").hidden = !query || matches > 0;
  const nav = root.querySelector(".cfg-directory nav");
  if (!query && current && nav.scrollWidth > nav.clientWidth) {
    const item = current.button.getBoundingClientRect();
    const strip = nav.getBoundingClientRect();
    nav.scrollLeft += Math.min(0, item.left - strip.left) + Math.max(0, item.right - strip.right);
  }
}

function renderConfigPanel() {
  const container = document.getElementById("configContainer");
  if (!container) return;
  const expanded = new Map([...container.querySelectorAll("details[id]")].map(panel => [panel.id, panel.open]));
  const entries = Object.entries(configSchema || {});
  if (!expanded.size) {
    if (!entries.length) {
      setBoxMessage(container, "hint", "离线模式下无法读取宿主配置表，请在 AstrBot 侧边栏打开。");
      buildConfigDirectory();
      return;
    }
    container.replaceChildren();
  }

  entries.forEach(([secKey, secDef]) => {
    if (!isPlainObj(secDef) || !isPlainObj(secDef.items)) return;
    // 宿主重新拉取时就地刷新已有控件，保留节点及事件绑定。
    const existing = document.getElementById(`config-section-${secKey}`);
    if (existing) {
      existing.querySelectorAll("[data-cfg-sec]").forEach(control => {
        const id = control.getAttribute("data-cfg-key");
        const value = pluginConfig[secKey]?.[id];
        const def = secDef.items[id];
        if (!def) return;
        const val = value === undefined ? def.default : value;
        if (def.type === "bool") control.checked = safeBool(val, Boolean(def.default));
        else if (def.type === "list") control.value = Array.isArray(val) ? val.join("\n") : "";
        else if (secKey === "studio_ai" && control.tagName === "SELECT") renderStudioModelOptions(control, String(val || ""));
        else control.value = String(val ?? "");
      });
      return;
    }
    const card = document.createElement("details");
    card.className = "card config-fold";
    card.id = `config-section-${secKey}`;
    card.open = expanded.get(card.id) ?? secKey === "general";
    const heading = document.createElement("summary");
    heading.textContent = secKey === "companion_bridge" ? "陪伴同步与插件桥接" : (secDef.description || secKey);
    card.appendChild(heading);
    if (secKey === "general") {
      const banner = appendTimelineText(card, "p", "overview-companion-banner",
        "已开启陪伴插件联动 · 核心用户与基础关系以陪伴插件为主");
      banner.id = "overviewCompanionBanner";
      banner.hidden = !overviewCompanionLinked;
    }
    if (secDef.hint) { const sh = document.createElement("div"); sh.className = "hint"; sh.textContent = secDef.hint; card.appendChild(sh); }

    const swGrid = document.createElement("div"); swGrid.className = "cfg-switch-grid";
    const fieldGrid = document.createElement("div"); fieldGrid.className = "cfg-fields-grid";
    const curSec = isPlainObj(pluginConfig[secKey]) ? pluginConfig[secKey] : {};
    if (secKey === "companion_bridge") {
      appendTimelineText(card, "p", "hint", "世界提供四类背景，工坊只读展示陪伴生成的完整日程。");
      const status = appendTimelineText(card, "div", "hint", "正在读取联通状态…");
      status.id = "integrationStatusList";
      status.setAttribute("role", "status");
    }

    Object.entries(secDef.items).forEach(([itemKey, itemDef]) => {
      if (!isPlainObj(itemDef)) return;
      const val = curSec[itemKey] !== undefined ? curSec[itemKey] : itemDef.default;
      const t = itemDef.type || "string";
      const onCh = () => markConfigFieldDirty(secKey, itemKey);

      if (t === "bool") {
        const swCard = document.createElement("div"); swCard.className = "cfg-switch-card";
        const lbl = document.createElement("label"); lbl.className = "lw-switch";
        const ctrl = document.createElement("input"); ctrl.type = "checkbox"; ctrl.checked = safeBool(val, Boolean(itemDef.default));
        ctrl.setAttribute("data-cfg-sec", secKey); ctrl.setAttribute("data-cfg-key", itemKey); ctrl.setAttribute("data-cfg-type", t);
        ctrl.addEventListener("change", onCh);
        const sp = document.createElement("span"); sp.textContent = itemDef.description || itemKey;
        lbl.appendChild(ctrl); lbl.appendChild(sp); swCard.appendChild(lbl);
        if (itemDef.hint) { const ih = document.createElement("div"); ih.className = "hint"; ih.textContent = itemDef.hint; swCard.appendChild(ih); }
        if (secKey === "companion_bridge" && itemKey === "sync_companion_today") card.appendChild(swCard);
        else swGrid.appendChild(swCard);
        return;
      }

      const wrap = document.createElement("div");
      const lbl = document.createElement("label"); lbl.textContent = itemDef.description || itemKey;
      let ctrl;
      if (itemDef.description === "世界工坊 AI 润色/向导专用模型") {
        ctrl = document.createElement("select");
        lbl.append(ctrl);
        wrap.append(lbl);
        renderStudioModelOptions(ctrl, String(val || ""));
      } else if (Array.isArray(itemDef.options) && itemDef.options.length) {
        wrap.appendChild(lbl); ctrl = document.createElement("select");
        itemDef.options.forEach(ov => { const o = document.createElement("option"); o.value = ov; o.textContent = ov; ctrl.appendChild(o); });
        ctrl.value = String(val ?? itemDef.default ?? ""); wrap.appendChild(ctrl);
      } else if (t === "list") {
        wrap.style.gridColumn = "1 / -1"; wrap.appendChild(lbl);
        ctrl = document.createElement("textarea"); ctrl.value = Array.isArray(val) ? val.join("\n") : ""; wrap.appendChild(ctrl);
      } else if (t === "int" || t === "float") {
        wrap.appendChild(lbl); ctrl = document.createElement("input"); ctrl.type = "number";
        ctrl.step = t === "float" ? "0.05" : "1"; ctrl.value = val !== undefined && val !== null ? String(val) : "";
        if (Number.isFinite(itemDef.min)) ctrl.min = String(itemDef.min);
        if (Number.isFinite(itemDef.max)) ctrl.max = String(itemDef.max);
        if (secKey === "travel_and_ecology" && itemKey === "daily_schedule_count") {
          ctrl.min = "6"; ctrl.max = "16";
        }
        wrap.appendChild(ctrl);
      } else {
        wrap.appendChild(lbl); ctrl = document.createElement("input"); ctrl.type = "text"; ctrl.value = String(val ?? ""); wrap.appendChild(ctrl);
      }
      ctrl.setAttribute("data-cfg-sec", secKey); ctrl.setAttribute("data-cfg-key", itemKey); ctrl.setAttribute("data-cfg-type", t);
      ctrl.addEventListener("input", onCh); ctrl.addEventListener("change", onCh);
      if (itemDef.hint) { const ih = document.createElement("div"); ih.className = "hint"; ih.textContent = itemDef.hint; wrap.appendChild(ih); }
      fieldGrid.appendChild(wrap);
    });

    if (secKey === "companion_bridge") {
      const advanced = document.createElement("details");
      appendTimelineText(advanced, "summary", "", "高级桥接设置与每日刷新");
      advanced.append(swGrid, fieldGrid);
      card.appendChild(advanced);
    } else {
      if (swGrid.childElementCount > 0) card.appendChild(swGrid);
      if (fieldGrid.childElementCount > 0) card.appendChild(fieldGrid);
    }
    container.appendChild(card);
  });
  buildConfigDirectory();
  renderIntegrationStatus(integrationStatus, currentOverviewClock().expired);
}

function openConfigSection(section) {
  selectedConfigSection = section;
  document.querySelector(".lw-tab-config .cfg-search input").value = "";
  filterConfigModules();
  const panel = document.getElementById(section === "config-diagnostics" ? section : `config-section-${section}`);
  if (!panel) return;
  panel.open = true;
  panel.scrollIntoView({ block: "start", behavior: "smooth" });
  if (window.navigator?.userActivation?.isActive !== false) panel.querySelector("summary")?.focus({ preventScroll: true });
}

