const state = {
  teachers: [],
  classes: [],
  schedules: [],
  assignments: [],
  submissions: [],
  progress: [],
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function toast(message) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.add("show");
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => node.classList.remove("show"), 2200);
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "请求失败");
  return data;
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function fillSelects() {
  const classOptions = state.classes
    .map((item) => `<option value="${item.id}">${item.name}</option>`)
    .join("");
  const teacherOptions = state.teachers
    .map((item) => `<option value="${item.id}">${item.name} · ${item.subject}</option>`)
    .join("");
  $$('select[name="classId"]').forEach((node) => {
    node.innerHTML = classOptions;
  });
  $$('select[name="teacherId"]').forEach((node) => {
    node.innerHTML = teacherOptions;
  });
  $('select[name="assignmentId"]').innerHTML = state.assignments
    .map((item) => `<option value="${item.id}">${item.title} · ${item.className}</option>`)
    .join("");
}

function renderSummary(summary) {
  const items = [
    ["班级", summary.classCount],
    ["排课", summary.scheduleCount],
    ["作业", summary.assignmentCount],
    ["待批改", summary.pendingReview],
    ["平均分", summary.averageScore],
    ["需关注", summary.attentionCount],
  ];
  $("#summary").innerHTML = items
    .map(([label, value]) => `<article class="metric"><span>${label}</span><strong>${value}</strong></article>`)
    .join("");
}

function formatDateTime(value) {
  return value ? value.replace("T", " ") : "";
}

function renderSchedules() {
  $("#scheduleList").innerHTML = state.schedules
    .map(
      (item) => `
      <article class="item">
        <div>
          <h3>${item.title}</h3>
          <div class="meta">
            <span>${item.className}</span>
            <span>${item.teacherName}</span>
            <span>${item.room}</span>
            <span>${formatDateTime(item.startsAt)} - ${formatDateTime(item.endsAt)}</span>
          </div>
        </div>
        <span class="pill">已排课</span>
      </article>
    `,
    )
    .join("");
}

function renderAssignments() {
  $("#assignmentList").innerHTML = state.assignments
    .map(
      (item) => `
      <article class="item">
        <div>
          <h3>${item.title}</h3>
          <p>${item.description}</p>
          <div class="meta">
            <span>${item.className}</span>
            <span>${item.teacherName}</span>
            <span>截止 ${item.dueDate}</span>
          </div>
        </div>
        <span class="pill warning">已发布</span>
      </article>
    `,
    )
    .join("");
}

function renderSubmissions() {
  $("#submissionList").innerHTML = state.submissions
    .map((item) => {
      const reviewed = item.status === "reviewed";
      return `
        <article class="item">
          <div>
            <h3>${item.studentName} · ${item.assignmentTitle}</h3>
            <p>${item.content}</p>
            <div class="meta">
              <span>提交 ${new Date(item.submittedAt).toLocaleString("zh-CN")}</span>
              ${reviewed ? `<span>得分 ${item.score}</span><span>${item.feedback || "无评语"}</span>` : ""}
            </div>
          </div>
          ${
            reviewed
              ? '<span class="pill">已批改</span>'
              : `<form class="review-form" data-id="${item.id}">
                  <label>分数<input name="score" type="number" min="0" max="100" required /></label>
                  <label>评语<input name="feedback" placeholder="给学生的反馈" /></label>
                  <button type="submit">批改</button>
                </form>`
          }
        </article>
      `;
    })
    .join("");
}

function renderProgress() {
  $("#progressList").innerHTML = state.progress
    .map((item) => {
      const percent = Math.min(100, Math.round((item.completedLessons / item.totalLessons) * 100));
      return `
        <article class="item">
          <div>
            <h3>${item.studentName} · ${item.courseName}</h3>
            <p>${item.note || "暂无备注"}</p>
            <div class="meta">
              <span>${item.className}</span>
              <span>${item.completedLessons}/${item.totalLessons} 课时</span>
              <span>掌握度 ${item.mastery}%</span>
            </div>
          </div>
          <div>
            <span class="pill ${item.risk === "attention" ? "danger" : ""}">
              ${item.risk === "attention" ? "需关注" : "正常"}
            </span>
            <div class="progress-bar" aria-label="课时进度"><span style="width:${percent}%"></span></div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderImportResult(result) {
  $("#importedCount").textContent = result.imported;
  $("#skippedCount").textContent = result.skipped.length;

  if (result.skipped.length > 0) {
    $("#skippedList").innerHTML = `
      <h3>跳过的行</h3>
      <table class="skipped-table">
        <thead>
          <tr><th>行号</th><th>原因</th></tr>
        </thead>
        <tbody>
          ${result.skipped
            .map((item) => `<tr><td>第 ${item.row} 行</td><td>${item.reason}</td></tr>`)
            .join("")}
        </tbody>
      </table>
    `;
  } else {
    $("#skippedList").innerHTML = "";
  }

  $("#importResult").classList.remove("hidden");
}

function render(data) {
  Object.assign(state, data);
  renderSummary(data.summary);
  fillSelects();
  renderSchedules();
  renderAssignments();
  renderSubmissions();
  renderProgress();
}

async function load() {
  render(await request("/api/overview"));
}

async function submitForm(form, url, successText) {
  try {
    await request(url, { method: "POST", body: JSON.stringify(formData(form)) });
    form.reset();
    await load();
    toast(successText);
  } catch (error) {
    toast(error.message);
  }
}

function bindTabs() {
  $$(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".tab").forEach((node) => node.classList.remove("active"));
      $$(".panel").forEach((node) => node.classList.remove("active"));
      tab.classList.add("active");
      $(`#${tab.dataset.tab}Panel`).classList.add("active");
    });
  });
}

function bindForms() {
  $("#scheduleForm").addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, "/api/schedules", "排课已保存");
  });
  $("#assignmentForm").addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, "/api/assignments", "作业已发布");
  });
  $("#submissionForm").addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, "/api/submissions", "作业已提交");
  });
  $("#progressForm").addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, "/api/progress", "进度已更新");
  });
  $("#submissionList").addEventListener("submit", async (event) => {
    if (!event.target.classList.contains("review-form")) return;
    event.preventDefault();
    try {
      await request(`/api/submissions/${event.target.dataset.id}`, {
        method: "PATCH",
        body: JSON.stringify(formData(event.target)),
      });
      await load();
      toast("批改已保存");
    } catch (error) {
      toast(error.message);
    }
  });
  $("#refreshBtn").addEventListener("click", async () => {
    await load();
    toast("数据已刷新");
  });

  $("#selectFileBtn").addEventListener("click", () => {
    $("#csvFileInput").click();
  });

  $("#csvFileInput").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (file) {
      $("#selectedFileName").textContent = file.name;
      $("#importBtn").disabled = false;
    } else {
      $("#selectedFileName").textContent = "未选择文件";
      $("#importBtn").disabled = true;
    }
  });

  $("#downloadTemplateBtn").addEventListener("click", () => {
    const header = "学生姓名,班级,课程,已上课时,总课时,掌握度,备注";
    const sample = '张三,七年级 A 班,数学提高,5,12,75,基础扎实，需加强应用题\n李四,八年级 B 班,英语阅读,3,10,55,阅读速度较慢，需要多练习';
    const content = `${header}\n${sample}`;
    const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "学习进度导入模板.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  $("#importBtn").addEventListener("click", async () => {
    const fileInput = $("#csvFileInput");
    const file = fileInput.files[0];
    if (!file) {
      toast("请先选择 CSV 文件");
      return;
    }

    const importBtn = $("#importBtn");
    importBtn.disabled = true;
    importBtn.textContent = "导入中...";

    try {
      const text = await file.text();
      const result = await request("/api/progress/import", {
        method: "POST",
        body: JSON.stringify({ csvContent: text }),
      });

      state.progress = result.progress;
      renderSummary(result.summary);
      renderProgress();
      renderImportResult(result);

      const attentionText = result.summary.attentionCount > 0 ? `，其中 ${result.summary.attentionCount} 条需关注` : "";
      toast(`导入完成：成功 ${result.imported} 条，跳过 ${result.skipped.length} 条${attentionText}`);

      fileInput.value = "";
      $("#selectedFileName").textContent = "未选择文件";
    } catch (error) {
      toast(error.message);
    } finally {
      importBtn.disabled = false;
      importBtn.textContent = "开始导入";
    }
  });

  $("#closeResultBtn").addEventListener("click", () => {
    $("#importResult").classList.add("hidden");
  });
}

bindTabs();
bindForms();
load().catch((error) => toast(error.message));
