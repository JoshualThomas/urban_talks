// 🔐 LOGIN CHECK
let role = localStorage.getItem("role");
if (!role) window.location = "login.html";

if (role !== "admin") {
    document.getElementById("adminBtn").style.display = "none";
}

// 📦 LOAD DATA
let issues = JSON.parse(localStorage.getItem("issues")) || [];
let currentStatusFilter = "All";

// 📄 PAGE SWITCH
function showPage(id) {
    // Hide all pages
    document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));

    // Show selected page
    document.getElementById(id).classList.remove("hidden");

    // Load data based on page
    if (id === "track") {
        displayIssues();
    }

    if (id === "admin") {
        displayAdminPanel();   // ✅ THIS is the missing part
    }
}

// 📝 SUBMIT ISSUE
document.getElementById("issueForm").addEventListener("submit", function(e) {
    e.preventDefault();

    let file = document.getElementById("image").files[0];
    let reader = new FileReader();

    reader.onload = function() {
    let issue = {
        id: Date.now(),
        title: document.getElementById("title").value,
        category: document.getElementById("category").value,
        description: document.getElementById("description").value,
        location: document.getElementById("location").value,

        // ✅ ADD THESE
        name: document.getElementById("userName").value || "Anonymous",
        email: document.getElementById("userEmail").value || "Not provided",
        date: new Date().toLocaleString(),

        status: "Pending",
        votes: 0,
        comments: [],
        response: "",
        image: reader.result
    };

    issues.push(issue);
    localStorage.setItem("issues", JSON.stringify(issues));

    alert("✅ Issue Submitted!");

    showPage("track");
    displayIssues();
    updateStats();
    document.getElementById("issueForm").reset();
};

    if (file) reader.readAsDataURL(file);
    else reader.onload();
});

// 📊 DISPLAY ISSUES
function displayIssues() {
    let list = document.getElementById("issueList");
    list.innerHTML = "";

    let categoryFilter = document.getElementById("filterCategory").value;

    issues.forEach(issue => {

        if (currentStatusFilter !== "All" && issue.status !== currentStatusFilter) return;
        if (categoryFilter !== "All" && !issue.category.includes(categoryFilter)) return;

        let statusClass =
            issue.status === "Pending" ? "pending" :
            issue.status === "In Progress" ? "progress" : "resolved";

        let icon =
            issue.category.includes("Garbage") ? "🗑️" :
            issue.category.includes("Road") ? "🚧" :
            issue.category.includes("Light") ? "💡" :
            issue.category.includes("Pollution") ? "🌫️" :
            "📍";

        let div = document.createElement("div");
        div.className = "issue-card";

        div.innerHTML = `
            <div class="issue-header">
                <h3>${icon} ${issue.title}</h3>
                <span class="badge ${statusClass}">${issue.status}</span>
            </div>

            <div class="issue-body">
                <p><b>👤 Name:</b> ${issue.name}</p>
                <p><b>📂 Category:</b> ${issue.category}</p>
                <p><b>📍 Location:</b> ${issue.location || "Not specified"}</p>
                <p><b>📅 Date:</b> ${issue.date}</p>
            </div>

            ${issue.image ? `<img src="${issue.image}" class="issue-img">` : ""}

            <div class="issue-footer">
                <button onclick="upvote(${issue.id})">👍 ${issue.votes}</button>
                ${role === "admin" ? `<button onclick="changeStatus(${issue.id})">Update</button>` : ""}
                ${role === "admin" ? `<button onclick="deleteIssue(${issue.id})">❌ Delete</button>` : ""}
            </div>

            ${role === "admin" ? `
                <input id="res-${issue.id}" placeholder="Official response...">
                <button onclick="addResponse(${issue.id})">Reply</button>
            ` : ""}

            ${issue.response ? `<p class="response">🧑‍💼 Admin: ${issue.response}</p>` : ""}

            <div class="comments">
                <h4>💬 Comments</h4>
                ${issue.comments.map(c => `<p>• ${c}</p>`).join("")}
                <input id="c-${issue.id}" placeholder="Write comment...">
                <button onclick="addComment(${issue.id})">Add</button>
            </div>
        `;

        list.appendChild(div);
    });
}

// 🔄 CHANGE STATUS
function changeStatus(id) {
    let issue = issues.find(i => i.id === id);

    if (issue.status === "Pending") issue.status = "In Progress";
    else if (issue.status === "In Progress") issue.status = "Resolved";

    localStorage.setItem("issues", JSON.stringify(issues));
    showToast("Status Updated!");
    displayIssues();
    updateStats();
}

// 👍 UPVOTE
function upvote(id) {
    let issue = issues.find(i => i.id === id);
    issue.votes++;

    localStorage.setItem("issues", JSON.stringify(issues));
    displayIssues();
}

// 💬 COMMENT
function addComment(id) {
    let issue = issues.find(i => i.id === id);
    let input = document.getElementById("c-" + id);

    if (!input.value.trim()) return;

    issue.comments.push(input.value);
    localStorage.setItem("issues", JSON.stringify(issues));
    displayIssues();
}

// 🧑‍💼 ADMIN DELETE
function deleteIssue(id) {
    if (!confirm("Delete this issue?")) return;

    issues = issues.filter(i => i.id !== id);
    localStorage.setItem("issues", JSON.stringify(issues));

    displayIssues();
    updateStats();
}

// 🧑‍💼 ADMIN RESPONSE
function addResponse(id) {
    let issue = issues.find(i => i.id === id);
    let input = document.getElementById("res-" + id);

    issue.response = input.value;
    localStorage.setItem("issues", JSON.stringify(issues));
    displayIssues();
}

// 🎯 FILTER
function setStatusFilter(status, event) {
    currentStatusFilter = status;

    document.querySelectorAll(".status-filters button").forEach(btn => {
        btn.style.background = "#ddd";
        btn.style.color = "black";
    });

    event.target.style.background = "#2e7d32";
    event.target.style.color = "white";

    displayIssues();
}

// 🔔 TOAST
function showToast(msg) {
    let toast = document.createElement("div");
    toast.className = "toast";
    toast.innerText = msg;

    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// 📊 STATS
function updateStats() {
    let total = issues.length;
    let resolved = issues.filter(i => i.status === "Resolved").length;

    let totalEl = document.getElementById("totalIssues");
    let resolvedEl = document.getElementById("resolvedIssues");

    if (totalEl) totalEl.innerText = total;
    if (resolvedEl) resolvedEl.innerText = resolved;
}

// 🚪 LOGOUT
function logout() {
    localStorage.removeItem("role");
    window.location = "login.html";
}

// 🚀 INITIAL LOAD
updateStats();
function displayAdminPanel() {
    let list = document.getElementById("adminList");
    list.innerHTML = "";

    issues.forEach(issue => {
        let div = document.createElement("div");
        div.className = "admin-card";

        div.innerHTML = `
            <h3>📌 ${issue.title}</h3>

            <p><b>👤 Name:</b> ${issue.name}</p>
            <p><b>📧 Email:</b> ${issue.email}</p>
            <p><b>📂 Category:</b> ${issue.category}</p>
            <p><b>📄 Description:</b> ${issue.description}</p>
            <p><b>📍 Location:</b> ${issue.location}</p>
            <p><b>📅 Date:</b> ${issue.date}</p>
            <p><b>Status:</b> ${issue.status}</p>

            ${issue.image ? `<img src="${issue.image}" class="issue-img">` : ""}

            <br>

            <button onclick="changeStatus(${issue.id})">🔄 Change Status</button>
            <button onclick="deleteIssue(${issue.id})">❌ Delete</button>

            <br><br>

            <input id="res-${issue.id}" placeholder="Official response...">
            <button onclick="addResponse(${issue.id})">💬 Reply</button>

            ${issue.response ? `<p class="response">🧑‍💼 Admin: ${issue.response}</p>` : ""}

            <div class="comments">
                <h4>💬 Comments</h4>
                ${issue.comments.map(c => `<p>• ${c}</p>`).join("")}
            </div>
        `;

        list.appendChild(div);
    });
}
