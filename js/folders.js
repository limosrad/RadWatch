
function render() {
  renderFolders();
  $("bookmarkTools").classList.toggle("hidden", view !== "bookmarks");
  $("searchBtn").classList.toggle("hidden", view === "bookmarks");

  const criteriaPanel = $("criteriaPanel");
  const bookmarksButton = $("bookmarksView");
  const allButton = $("allView");
  bookmarksButton.classList.toggle("active", view === "bookmarks");
  allButton.classList.toggle("active", view === "all");

  if (view === "bookmarks") {
    criteriaPanel.classList.add("hidden");
    $("pageTitle").textContent = "Bookmarks";
    $("pageSub").textContent = "Articles saved to your personal library";
    renderBookmarks();
  } else if (view === "all") {
    criteriaPanel.classList.add("hidden");
    $("pageTitle").textContent = "All results";
    $("pageSub").textContent = "Latest results from your current session";
    renderArticles();
  } else {
    criteriaPanel.classList.remove("hidden");
    renderCriteria();
    renderArticles();
  }
}


function renderFolders() {
  const list = $("folderList");
  const folderViewActive = view === "folder" && !!current();
  $("editFolder").disabled = !folderViewActive;
  $("deleteFolder").disabled = !folderViewActive;
  $("deleteFolder").title = folderViewActive ? "Delete selected folder" : "Select a folder to delete it";

  list.innerHTML = state.folders.map(f => `
    <button class="folder ${view === "folder" && f.id === active ? "active" : ""}"
      data-folder="${esc(f.id)}">
      <span>▰ ${esc(f.name)}</span>
    </button>
  `).join("");

  list.querySelectorAll("[data-folder]").forEach(button => {
    button.onclick = () => {
      active = button.dataset.folder;
      view = "folder";

      render();

      // Collapse search criteria whenever a folder is opened.
      $("criteriaBody").classList.add("hidden");
      $("toggleCriteria").textContent = "Show";
      $("criteriaPanel").classList.remove("hidden");

      $("pageTitle").textContent = current()?.name || "Library";
      $("pageSub").textContent =
        "Articles matching this folder's criteria";
    };
  });

  if (view === "folder") {
    const folder = current();
    $("pageTitle").textContent = folder?.name || "Library";
    $("pageSub").textContent =
      "Articles matching this folder's criteria";
  }
}


function renderCriteria() {
  const f = current();
  if (!f) return;

  $("dateRange").value = f.range || "30";
  $("sortOrder").value = f.sort || "date";
  $("dateFrom").value = f.from || "";
  $("dateTo").value = f.to || "";

  $("dateFrom").disabled =
    $("dateTo").disabled = f.range !== "custom";

  $("resultLimit").value = String(f.limit || "50");

  // Alphabetically sorted article types.
  const sortedTypes = [...TYPES].sort((a, b) =>
    a.localeCompare(b)
  );

  $("typeOptions").innerHTML = sortedTypes.map(type => `
    <label class="chip">
      <input type="checkbox"
        name="articleType"
        value="${esc(type)}"
        ${f.types?.includes(type) ? "checked" : ""}>
      ${esc(type)}
    </label>
  `).join("");

  // Alphabetically sorted journals.
  const sortedJournals = [...allJournals()].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  $("journalOptions").innerHTML = sortedJournals.map(journal => `
    <label class="chip">
      <input type="checkbox"
        name="journal"
        value="${esc(journal.issn)}"
        ${f.journals?.includes(journal.issn) ? "checked" : ""}>
      ${esc(journal.name)}${journal.kind === "custom" ? " · Custom" : ""}
    </label>
  `).join("");

  // Select all / Clear all article types.
  $("typeSelectAll").onclick = () => {
    document.querySelectorAll(
      'input[name="articleType"]'
    ).forEach(input => input.checked = true);
  };

  $("typeClearAll").onclick = () => {
    document.querySelectorAll(
      'input[name="articleType"]'
    ).forEach(input => input.checked = false);
  };

  // Select all / Clear all journals.
  $("journalSelectAll").onclick = () => {
    document.querySelectorAll(
      'input[name="journal"]'
    ).forEach(input => input.checked = true);
  };

  $("journalClearAll").onclick = () => {
    document.querySelectorAll(
      'input[name="journal"]'
    ).forEach(input => input.checked = false);
  };
}


function captureCriteria() {
  const f = current();
  if (!f) return;

  f.range = $("dateRange").value;
  f.sort = $("sortOrder").value;
  f.from = $("dateFrom").value;
  f.to = $("dateTo").value;

  f.types = [
    ...document.querySelectorAll(
      'input[name="articleType"]:checked'
    )
  ].map(input => input.value);

  f.journals = [
    ...document.querySelectorAll(
      'input[name="journal"]:checked'
    )
  ].map(input => input.value);

  f.limit = String(Math.min(1000, Math.max(1, Number($("resultLimit").value) || 50)));
  $("resultLimit").value = f.limit;

  // Clear any old keyword filters from saved folder settings.
  f.include = "";
  f.exclude = "";
}


function openFolder(edit = false) {
  const f = current();

  $("folderName").value =
    edit && f ? f.name : "";

  $("folderDialog").showModal();

  $("folderForm").onsubmit = event => {
    if (event.submitter?.value !== "save") return;

    event.preventDefault();

    const name = $("folderName").value.trim();
    if (!name) return;

    if (edit && f) {
      f.name = name;
    } else {
      const newFolder = {
        id: uid(),
        kind: "user",
        name,
        types: [],
        journals: [],
        range: "30",
        from: "",
        to: "",
        sort: "date",
        include: "",
        exclude: "",
        limit: "50"
      };

      state.folders.push(newFolder);
      rememberOpeningFolderCriteria(newFolder);
      active = newFolder.id;
    }

    persist();
    $("folderDialog").close();
    view = "folder";
    render();
    $("criteriaPanel").classList.remove("hidden");
    showStatus("Folder saved.");
  };
}


function deleteCurrentFolder(){
  const folder=current();
  if(!folder)return;
  if(state.folders.length<=1){showStatus("RadWatch must retain at least one folder. Create another folder before deleting this one.",true);return;}
  if(!confirm(`Delete the folder “${folder.name}”? This will not delete bookmarks or saved articles.`))return;
  state.folders=state.folders.filter(item=>item.id!==folder.id);
  active=state.folders[0]?.id||null;
  view="folder";
  persist();
  render();
  showStatus(`Folder “${folder.name}” deleted. Bookmarks were preserved.`);
}

// Dedicated folder manager: edits folder metadata and search criteria in one place.
let managerFolderId = null;

function renderFolderManager() {
  const list = $("managerFolderList");
  const selected = state.folders.find(folder => folder.id === managerFolderId);
  list.innerHTML = state.folders.map((folder, index) => `
    <div class="manager-folder-item">
      <button type="button" class="${folder.id === managerFolderId ? "selected" : ""}" data-manager-select="${esc(folder.id)}">
        ${esc(folder.name)} <span class="tiny muted">${folder.kind === "default" ? "· Default" : "· Custom"}</span>
      </button>
      <div class="manager-order">
        <button type="button" data-manager-move="up" data-manager-id="${esc(folder.id)}" aria-label="Move ${esc(folder.name)} up" ${index === 0 ? "disabled" : ""}>↑</button>
        <button type="button" data-manager-move="down" data-manager-id="${esc(folder.id)}" aria-label="Move ${esc(folder.name)} down" ${index === state.folders.length - 1 ? "disabled" : ""}>↓</button>
      </div>
    </div>`).join("");

  list.querySelectorAll("[data-manager-select]").forEach(button => {
    button.onclick = () => { managerFolderId = button.dataset.managerSelect; renderFolderManager(); };
  });
  list.querySelectorAll("[data-manager-move]").forEach(button => {
    button.onclick = () => {
      const index = state.folders.findIndex(folder => folder.id === button.dataset.managerId);
      const next = button.dataset.managerMove === "up" ? index - 1 : index + 1;
      if (index < 0 || next < 0 || next >= state.folders.length) return;
      [state.folders[index], state.folders[next]] = [state.folders[next], state.folders[index]];
      persist(); renderFolderManager(); renderFolders();
    };
  });

  const editorIds = ["managerFolderName", "managerDateRange", "managerSortOrder", "managerDateFrom", "managerDateTo", "managerResultLimit", "managerTypeOptions", "managerJournalOptions", "managerSaveFolder", "managerDeleteFolder"];
  editorIds.forEach(id => { $(id).disabled = !selected; });
  $("managerFolderKind").textContent = selected ? (selected.kind === "default" ? "Built-in folder" : "User-created folder") : "Select a folder";
  if (!selected) {
    $("managerFolderName").value = "";
    $("managerTypeOptions").innerHTML = "";
    $("managerJournalOptions").innerHTML = "";
    return;
  }

  $("managerFolderName").value = selected.name;
  $("managerDateRange").value = selected.range || "30";
  $("managerSortOrder").value = selected.sort || "date";
  $("managerDateFrom").value = selected.from || "";
  $("managerDateTo").value = selected.to || "";
  $("managerDateFrom").disabled = $("managerDateTo").disabled = selected.range !== "custom";
  $("managerResultLimit").value = String(selected.limit || "50");

  $("managerTypeOptions").innerHTML = [...TYPES].sort((a,b)=>a.localeCompare(b)).map(type => `
    <label class="chip"><input type="checkbox" name="managerArticleType" value="${esc(type)}" ${selected.types?.includes(type) ? "checked" : ""}>${esc(type)}</label>`).join("");
  $("managerJournalOptions").innerHTML = [...allJournals()].sort((a,b)=>a.name.localeCompare(b.name)).map(journal => `
    <label class="chip"><input type="checkbox" name="managerJournal" value="${esc(journal.issn)}" ${selected.journals?.includes(journal.issn) ? "checked" : ""}>${esc(journal.name)}${journal.kind === "custom" ? " · Custom" : ""}</label>`).join("");
}

function openFolderManager() {
  managerFolderId = current()?.id || state.folders[0]?.id || null;
  renderFolderManager();
  $("folderManagerDialog").showModal();
}

function saveManagedFolder() {
  const folder = state.folders.find(item => item.id === managerFolderId);
  if (!folder) return;
  const name = $("managerFolderName").value.trim();
  if (!name) { showStatus("Please enter a folder name.", true); return; }
  if (state.folders.some(item => item.id !== folder.id && item.name.trim().toLowerCase() === name.toLowerCase())) {
    showStatus("A folder with that name already exists.", true); return;
  }
  folder.name = name;
  folder.range = $("managerDateRange").value;
  folder.sort = $("managerSortOrder").value;
  folder.from = $("managerDateFrom").value;
  folder.to = $("managerDateTo").value;
  folder.limit = String(Math.min(1000, Math.max(1, Number($("managerResultLimit").value) || 50)));
  $("managerResultLimit").value = folder.limit;
  folder.types = [...document.querySelectorAll('input[name="managerArticleType"]:checked')].map(input => input.value);
  folder.journals = [...document.querySelectorAll('input[name="managerJournal"]:checked')].map(input => input.value);
  folder.include = "";
  folder.exclude = "";
  active = folder.id;
  view = "folder";
  persist();
  render();
  renderFolderManager();
  showStatus(`Settings for “${folder.name}” saved.`);
}

function addManagedFolder() {
  const folder = {
    id: uid(), kind: "user", name: "New folder", types: [], journals: [],
    range: "30", from: "", to: "", sort: "date", include: "", exclude: "", limit: "50"
  };
  let suffix = 2;
  while (state.folders.some(item => item.name.toLowerCase() === folder.name.toLowerCase())) folder.name = `New folder ${suffix++}`;
  state.folders.push(folder);
  rememberOpeningFolderCriteria(folder);
  managerFolderId = folder.id;
  active = folder.id;
  view = "folder";
  persist();
  render();
  renderFolderManager();
  $("managerFolderName").focus();
}

function deleteManagedFolder() {
  const folder = state.folders.find(item => item.id === managerFolderId);
  if (!folder) return;
  if (state.folders.length <= 1) { showStatus("RadWatch must retain at least one folder.", true); return; }
  if (!confirm(`Delete “${folder.name}”? This will not delete bookmarks or saved articles.`)) return;
  state.folders = state.folders.filter(item => item.id !== folder.id);
  if (active === folder.id) active = state.folders[0]?.id || null;
  managerFolderId = state.folders[0]?.id || null;
  view = "folder";
  persist();
  render();
  renderFolderManager();
  showStatus(`Folder “${folder.name}” deleted. Bookmarks were preserved.`);
}
