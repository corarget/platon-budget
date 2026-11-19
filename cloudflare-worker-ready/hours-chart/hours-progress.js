const chartSelector = ".hours-progress";
const minskDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Minsk" });
const dateLabel = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
const root = document.getElementById("root");

function duration(minutes) {
  return Math.floor(minutes / 60) + " ч " + (minutes % 60) + " мин";
}

function series(calendar, month, today) {
  const days = Array.from(calendar.querySelectorAll(".month-calendar button.calendar-day"), button => {
    const day = Number(button.querySelector("span")?.textContent);
    const value = /^(\d+):(\d{2})$/.exec(button.querySelector("b")?.textContent.trim() ?? "");
    return { day, minutes: value ? Number(value[1]) * 60 + Number(value[2]) : 0 };
  }).filter(entry => Number.isInteger(entry.day) && entry.day >= 1 && entry.day <= 31);
  const lastRecorded = days.findLast(entry => entry.minutes > 0)?.day ?? 0;
  const thisMonth = today.slice(0, 7);
  const end = month < thisMonth ? 31 : Math.max(lastRecorded, month === thisMonth ? Number(today.slice(-2)) : 0);
  return days.filter(entry => entry.day <= end);
}

function draw(figure, month, points, today) {
  figure.innerHTML = `
    <figcaption class="hours-progress-heading">
      <h3></h3>
      <div class="hours-progress-value"><span></span><strong></strong></div>
    </figcaption>
    <div class="hours-progress-body">
      <div aria-hidden="true" class="hours-progress-axis"></div>
      <div class="hours-progress-content">
        <div class="hours-progress-plot" tabindex="0" role="slider" aria-label="Рабочие часы за каждый день">
          <svg aria-hidden="true" viewBox="0 0 1000 200" preserveAspectRatio="none">
            <g class="hours-progress-bars"></g>
          </svg>
          <i aria-hidden="true" class="hours-progress-marker"></i>
        </div>
        <div aria-hidden="true" class="hours-progress-days"></div>
      </div>
    </div>`;
  const date = dateLabel.format(new Date(today + "T12:00:00Z"));
  const headingText = today.startsWith(month + "-") ? "На сегодняшний день (" + date + ")" : "Часы по дням";
  figure.querySelector("h3").textContent = headingText;
  const max = Math.max(0, ...points.map(point => point.minutes));
  if (!max) {
    const heading = figure.firstElementChild;
    heading.lastElementChild.remove();
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = "За этот месяц пока нет часов.";
    figure.replaceChildren(heading, message);
    return;
  }

  const stepHours = Math.max(1, Math.ceil(max / 240));
  const limit = stepHours * 4 * 60;
  const x = index => (index + 0.5) / points.length;
  const y = point => 1 - point.minutes / limit;
  const width = 1000 / points.length * 0.66;
  const bars = figure.querySelector(".hours-progress-bars");
  for (const [index, point] of points.entries()) {
    if (!point.minutes) continue;
    const bar = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bar.setAttribute("x", String(x(index) * 1000 - width / 2));
    bar.setAttribute("y", String(y(point) * 200));
    bar.setAttribute("width", String(width));
    bar.setAttribute("height", String((1 - y(point)) * 200));
    bar.setAttribute("rx", "3");
    bars.append(bar);
  }

  const axis = figure.querySelector(".hours-progress-axis");
  for (let tick = 4; tick >= 0; tick--) {
    const label = document.createElement("span");
    label.textContent = (stepHours * tick) + " ч";
    axis.append(label);
  }
  const labels = figure.querySelector(".hours-progress-days");
  const last = points.length - 1;
  const tickIndices = last < 9 ? [0, last] : [0, Math.round(last / 3), Math.round(last * 2 / 3), last];
  for (const index of new Set(tickIndices)) {
    const label = document.createElement("span");
    label.textContent = points[index].day;
    label.style.left = (x(index) * 100) + "%";
    labels.append(label);
  }

  const plot = figure.querySelector(".hours-progress-plot");
  const marker = plot.querySelector(".hours-progress-marker");
  const dateText = figure.querySelector(".hours-progress-value span");
  const value = figure.querySelector(".hours-progress-value strong");
  plot.setAttribute("aria-valuemin", String(points[0].day));
  plot.setAttribute("aria-valuemax", String(points[last].day));
  let active = last;
  let selected = last;
  function show(index) {
    active = Math.max(0, Math.min(last, index));
    const point = points[active];
    const label = dateLabel.format(new Date(month + "-" + String(point.day).padStart(2, "0") + "T12:00:00Z"));
    dateText.textContent = label;
    value.textContent = duration(point.minutes);
    plot.setAttribute("aria-valuenow", String(point.day));
    plot.setAttribute("aria-valuetext", label + ", " + value.textContent);
    marker.style.left = (x(active) * 100) + "%";
    marker.style.setProperty("--point-y", (y(point) * 100) + "%");
  }
  function pointerIndex(event) {
    const rect = plot.getBoundingClientRect();
    return Math.floor((event.clientX - rect.left) / Math.max(1, rect.width) * points.length);
  }
  show(last);
  plot.addEventListener("pointermove", event => {
    if (event.pointerType === "mouse") show(pointerIndex(event));
  });
  plot.addEventListener("pointerleave", () => show(selected));
  plot.addEventListener("click", event => {
    show(pointerIndex(event));
    selected = active;
  });
  plot.addEventListener("keydown", event => {
    const key = event.key;
    if (!["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Home", "End"].includes(key)) return;
    event.preventDefault();
    const backwards = key === "ArrowLeft" || key === "ArrowDown";
    show(key === "Home" ? 0 : key === "End" ? last : active + (backwards ? -1 : 1));
    selected = active;
  });
}

if (root) {
  let frame = 0;
  function update() {
    frame = 0;
    const report = root.querySelector(".hours-report");
    const calendar = report?.querySelector(".hours-report-calendar");
    const month = report?.querySelector(".hours-report-month select")?.value;
    if (!calendar || !/^\d{4}-\d{2}$/.test(month ?? "")) return;
    const today = minskDate.format(new Date());
    const points = series(calendar, month, today);
    if (!points.length && !calendar.querySelector(".month-calendar")) return;
    let figure = calendar.querySelector(chartSelector);
    if (!figure) {
      figure = document.createElement("figure");
      figure.className = chartSelector.slice(1);
      calendar.append(figure);
    }
    const signature = month + ":" + points.map(point => point.day + "/" + point.minutes).join(",");
    if (figure.dataset.series === signature) return;
    figure.dataset.series = signature;
    draw(figure, month, points, today);
  }

  const observer = new MutationObserver(changes => {
    if (!frame && changes.some(change => {
      const element = change.target.nodeType === 1 ? change.target : change.target.parentElement;
      return !element?.closest(chartSelector);
    })) frame = requestAnimationFrame(update);
  });
  observer.observe(root, { childList: true, subtree: true, characterData: true });
  root.addEventListener("change", event => {
    if (!frame && event.target.matches(".hours-report-month select")) frame = requestAnimationFrame(update);
  });
  update();
}
