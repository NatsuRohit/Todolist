let todos = [];
let currentEditingId = null;

const taskForm = document.getElementById("taskForm");
const submitBtn = document.getElementById("submitBtn");
const resetBtn = document.getElementById("resetBtn");

const inputName = document.getElementById("taskName");
const inputDesc = document.getElementById("taskDesc");
const inputTags = document.getElementById("taskTags");
const inputPriority = document.getElementById("taskPriority");
const inputDue = document.getElementById("taskDue");
const inputStatus = document.getElementById("taskStatus");

const upcomingList = document.getElementById("upcomingList");
const inProgressList = document.getElementById("inProgressList");
const completedList = document.getElementById("completedList");

const countUpcoming = document.getElementById("countUpcoming");
const countInProgress = document.getElementById("countInProgress");
const countCompleted = document.getElementById("countCompleted");

const searchInput = document.getElementById("searchInput");
const viewModalRoot = document.getElementById("viewModalRoot");

function formatDate(date) {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d)) return "";
  return d.toLocaleDateString();
}

function parseTags(text) {
  return text ? text.split(",").map(t => t.trim()).filter(Boolean) : [];
}

function renderTodos(filterText="") {
  const query = filterText.trim().toLowerCase();
  const list = todos.filter(t => {
    if (!query) return true;
    return t.name.toLowerCase().includes(query) ||
           (t.description||"").toLowerCase().includes(query) ||
           (t.tags||[]).some(tag => tag.toLowerCase().includes(query));
  });

  upcomingList.innerHTML = "";
  inProgressList.innerHTML = "";
  completedList.innerHTML = "";

  let up=0, ip=0, cp=0;

  list.forEach(task => {
    const card = document.createElement("div");
    card.className = "task-item";

    card.innerHTML = `
      <div class="task-top">
        <div class="task-name">
          <div>${task.name}</div>
          <div class="priority-chip priority-${task.priority}">${task.priority}</div>
        </div>
        <div class="task-meta">${task.dueDate ? `Due: ${formatDate(task.dueDate)}` : ""}</div>
      </div>
      <div class="task-meta">
        ${(task.tags && task.tags.length)? `Tags: ${task.tags.join(", ")}` : ""}
        ${task.description? `<div style="margin-top:6px">${task.description}</div>` : ""}
      </div>
      <div class="task-actions">
        <button class="btn-view">View</button>
        <button class="btn-edit">Edit</button>
        <button class="btn-delete">Delete</button>
        <button class="btn-move">Move</button>
      </div>
    `;

    const [btnView, btnEdit, btnDelete, btnMove] = card.querySelectorAll("button");
    btnView.onclick = ()=>viewTask(task._id);
    btnEdit.onclick = ()=>editTask(task._id);
    btnDelete.onclick = ()=>{ if(confirm("Delete this task?")) deleteTask(task._id); };
    btnMove.onclick = async ()=>{
      const newStatus = task.status==="upcoming"? "in-progress" : task.status==="in-progress"? "completed" : "upcoming";
      try { await updateTaskOnBackend(task._id, {status:newStatus}); await loadTasksFromBackend(); } 
      catch { alert("Failed to update status"); }
    };

    if(task.status==="upcoming") { upcomingList.appendChild(card); up++; }
    else if(task.status==="in-progress") { inProgressList.appendChild(card); ip++; }
    else { completedList.appendChild(card); cp++; }
  });

  countUpcoming.textContent = up;
  countInProgress.textContent = ip;
  countCompleted.textContent = cp;
}

async function loadTasksFromBackend() {
  const res = await fetch("/api/tasks");
  if(!res.ok) throw new Error("Failed to load tasks");
  todos = await res.json();
  renderTodos(searchInput.value);
}
async function addTaskToBackend(task) {
  const res = await fetch("/api/tasks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(task)});
  if(!res.ok) throw new Error("Failed to add task");
  return res.json();
}
async function updateTaskOnBackend(id, patches){
  const res = await fetch(`/api/tasks/${id}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(patches)});
  if(!res.ok) throw new Error("Failed to update task");
  return res.json();
}
async function deleteTask(id){
  const res = await fetch(`/api/tasks/${id}`,{method:"DELETE"});
  if(!res.ok){ alert("Failed to delete task"); return; }
  await loadTasksFromBackend();
  if(currentEditingId===id){ currentEditingId=null; taskForm.reset(); submitBtn.textContent="Add Task"; }
}

taskForm.addEventListener("submit", async e=>{
  e.preventDefault();
  const task = {
    name: inputName.value.trim(),
    description: inputDesc.value.trim(),
    tags: parseTags(inputTags.value),
    priority: inputPriority.value,
    dueDate: inputDue.value||"",
    status: inputStatus.value
  };
  if(!task.name) return alert("Please provide a task name.");
  try{
    if(currentEditingId){ await updateTaskOnBackend(currentEditingId,task); currentEditingId=null; submitBtn.textContent="Add Task"; }
    else await addTaskToBackend(task);
    taskForm.reset(); await loadTasksFromBackend();
  }catch(err){ alert(err.message); }
});

resetBtn.addEventListener("click", ()=>{ taskForm.reset(); currentEditingId=null; submitBtn.textContent="Add Task"; });

function editTask(id){
  const t = todos.find(x=>x._id===id); if(!t) return;
  inputName.value=t.name; inputDesc.value=t.description||""; inputTags.value=(t.tags||[]).join(", ");
  inputPriority.value=t.priority||"Medium"; inputDue.value=t.dueDate?t.dueDate.slice(0,10):""; inputStatus.value=t.status||"upcoming";
  currentEditingId=id; submitBtn.textContent="Save Changes"; window.scrollTo({top:0,behavior:"smooth"});
}

function viewTask(id){
  const t = todos.find(x=>x._id===id); if(!t) return;
  const modal=document.createElement("div"); modal.className="modal-overlay";
  const card=document.createElement("div"); card.className="modal-card";
  card.innerHTML=`
    <div class="modal-header"><h2>${t.name}</h2><button id="closeModal" class="modal-close-btn">✖</button></div>
    <div class="modal-body">
      <div><strong>Description:</strong><div>${t.description||"No description"}</div></div>
      <div><strong>Tags:</strong><span>${(t.tags&&t.tags.length)?t.tags.join(", "):"No tags"}</span></div>
      <div><strong>Priority:</strong><span>${t.priority}</span></div>
      <div><strong>Due Date:</strong><span>${t.dueDate?formatDate(t.dueDate):"N/A"}</span></div>
      <div><strong>Status:</strong><select id="modalStatus">
        <option value="upcoming">Upcoming</option>
        <option value="in-progress">In-Progress</option>
        <option value="completed">Completed</option>
      </select></div>
    </div>
    <div class="modal-footer"><button id="modalSave">Save</button><button id="modalClose">Close</button></div>
  `;
  modal.appendChild(card); viewModalRoot.appendChild(modal);
  modal.querySelector("#modalStatus").value=t.status||"upcoming";
  function closeModal(){ viewModalRoot.removeChild(modal); }
  modal.querySelector("#closeModal").onclick=closeModal;
  modal.querySelector("#modalClose").onclick=closeModal;
  modal.querySelector("#modalSave").onclick=async ()=>{
    const newStatus=modal.querySelector("#modalStatus").value;
    try{ await updateTaskOnBackend(t._id,{status:newStatus}); await loadTasksFromBackend(); closeModal(); } 
    catch{ alert("Failed to update status"); }
  };
  modal.addEventListener("click", e=>{ if(e.target===modal) closeModal(); });
}

searchInput.addEventListener("input", ()=>renderTodos(searchInput.value));

loadTasksFromBackend();