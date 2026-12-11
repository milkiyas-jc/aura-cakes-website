const state = {
  occasion: "Birthday", size: "Medium · 8 inch / 12–16 servings", shape: "Round", guests: 14,
  base: "Vanilla sponge", filling: "Vanilla buttercream", finish: "Buttercream",
  colour: "Ivory / cream", texture: "Smooth finish", decor: "Piped buttercream flowers",
  decorColour: "Matching the cake", message: "", baseNote: "", extraNote: "", previewDataUrl: null
};
const steps = [...document.querySelectorAll(".builder-step")];
let currentStep = 0;
const $ = (id) => document.getElementById(id);
$("year").textContent = new Date().getFullYear();

document.querySelectorAll("[data-choice]").forEach(group => {
  group.addEventListener("click", e => {
    const button = e.target.closest("button[data-value]");
    if (!button) return;
    group.querySelectorAll("button").forEach(b => b.classList.remove("selected"));
    button.classList.add("selected");
    state[group.dataset.choice] = button.dataset.value;
  });
});
["size","shape","colour","texture","decorColour","message","baseNote","extraNote"].forEach(id => {
  $(id)?.addEventListener("input", e => state[id] = e.target.value);
});
$("guests").addEventListener("input", e => {
  state.guests = Number(e.target.value);
  $("guestValue").textContent = state.guests;
});

function showStep(index) {
  currentStep = Math.max(0, Math.min(6, index));
  steps.forEach((step, i) => step.classList.toggle("active", i === currentStep));
  document.querySelectorAll(".progress-item").forEach((item, i) => {
    item.classList.toggle("active", i === currentStep);
    item.classList.toggle("done", i < currentStep);
  });
  $("backBtn").disabled = currentStep === 0;
  $("nextBtn").style.display = currentStep === 6 ? "none" : "inline-flex";
  $("stepCounter").textContent = `${String(currentStep+1).padStart(2,"0")} / 07`;
  $("mobileStepLabel").textContent = `STEP ${String(currentStep+1).padStart(2,"0")} OF 07`;
  $("progressBar").style.width = `${((currentStep+1)/7)*100}%`;
  if (currentStep === 5) renderSummary();
  if (currentStep === 6) renderContactSummary();
}
$("nextBtn").addEventListener("click", () => {
  if (currentStep === 4) renderSummary();
  showStep(currentStep + 1);
});
$("backBtn").addEventListener("click", () => showStep(currentStep - 1));
document.querySelectorAll("[data-progress]").forEach(item => {
  item.addEventListener("click", () => {
    const target = Number(item.dataset.progress);
    if (target <= currentStep) showStep(target);
  });
});

function readFormState() {
  state.size = $("size").value;
  state.shape = $("shape").value;
  state.colour = $("colour").value;
  state.texture = $("texture").value;
  state.decorColour = $("decorColour").value;
  state.message = $("message").value.trim();
  state.baseNote = $("baseNote").value.trim();
  state.extraNote = $("extraNote").value.trim();
}
function summaryHtml() {
  readFormState();
  const rows = [
    ["Occasion",state.occasion],["Size",state.size],["Shape",state.shape],["Guests",state.guests],
    ["Cake base",state.base],["Filling",state.filling],["Finish",state.finish],["Colour",state.colour],
    ["Texture",state.texture],["Decoration",state.decor],["Details",state.decorColour],
    ["Message",state.message || "No message"]
  ];
  return rows.map(([k,v]) => `<div><b>${escapeHtml(k)}:</b> ${escapeHtml(String(v))}</div>`).join("");
}
function renderSummary() { $("previewSummary").innerHTML = summaryHtml(); }
function renderContactSummary() {
  $("contactPreview").innerHTML = `<span>YOUR CAKE DESIGN</span><strong>${escapeHtml(state.occasion)} · ${escapeHtml(state.base)} · ${escapeHtml(state.finish)}</strong><small>${state.previewDataUrl ? "Your AI preview will be included with your request." : "Your selected design details will be included with your request."}</small>`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}

$("generatePreview").addEventListener("click", async () => {
  readFormState();
  const button = $("generatePreview");
  const status = $("previewStatus");
  button.disabled = true;
  button.textContent = "Creating your preview…";
  status.textContent = "Our AI baker is imagining your cake. This can take a little while.";
  try {
    const response = await fetch("/api/preview", {
      method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ ...state })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Preview generation failed.");
    state.previewDataUrl = `data:${data.mimeType || "image/png"};base64,${data.image}`;
    $("previewBox").innerHTML = `<img src="${state.previewDataUrl}" alt="AI-generated concept preview of your custom cake">`;
    status.textContent = "Your cake concept is ready. You can go back and change your choices.";
    renderContactSummary();
  } catch (error) {
    status.textContent = error.message + " You can still send your design request without an AI preview.";
  } finally {
    button.disabled = false;
    button.textContent = "✧ Generate my AI preview";
  }
});

$("orderForm").addEventListener("submit", async e => {
  e.preventDefault();
  readFormState();
  const form = e.currentTarget;
  const submit = form.querySelector("button[type=submit]");
  const status = $("orderStatus");
  submit.disabled = true;
  submit.textContent = "Sending your request…";
  status.textContent = "";
  const contact = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch("/api/orders", {
      method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({contact, cake: {...state, previewDataUrl: state.previewDataUrl ? "[AI preview generated]" : null}})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "We couldn't send your request.");
    status.textContent = `Thank you! Your request reference is ${data.reference}. Aura Cakes will contact you to discuss the details.`;
    form.reset();
    submit.textContent = "Request sent ✓";
  } catch (error) {
    status.textContent = error.message;
    submit.disabled = false;
    submit.textContent = "Send my cake request ↗";
  }
});

$("menuToggle").addEventListener("click", () => $("mainNav").classList.toggle("open"));
document.querySelectorAll("#mainNav a").forEach(a => a.addEventListener("click", () => $("mainNav").classList.remove("open")));
showStep(0);
