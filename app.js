import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://dmegehjytsvevdhtuzdk.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_xRtDR2j0DAq-JSvj7w05pA_nD_zvqsV";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const statusMessage = document.querySelector("#status");
const authPanel = document.querySelector("#auth-panel");
const notesPanel = document.querySelector("#notes-panel");
const loginForm = document.querySelector("#login-form");
const signupForm = document.querySelector("#signup-form");
const signoutButton = document.querySelector("#signout-button");
const signedInEmail = document.querySelector("#signed-in-email");
const noteForm = document.querySelector("#note-form");
const noteTitle = document.querySelector("#note-title");
const noteBody = document.querySelector("#note-body");
const editorTitle = document.querySelector("#editor-title");
const saveNoteButton = document.querySelector("#save-note-button");
const cancelEditButton = document.querySelector("#cancel-edit-button");
const notesList = document.querySelector("#notes-list");
const notesCount = document.querySelector("#notes-count");
const emptyState = document.querySelector("#empty-state");

let currentUser = null;
let editingNoteId = null;
let notesRequestId = 0;

function showStatus(message, kind = "info") {
  statusMessage.textContent = message;
  statusMessage.dataset.kind = kind;
}

function errorText(error) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "An unexpected error occurred. Please try again.";
}

function setBusy(form, busy) {
  for (const button of form.querySelectorAll('button[type="submit"]')) {
    button.disabled = busy;
  }
}

function resetNoteForm() {
  noteForm.reset();
  editingNoteId = null;
  editorTitle.textContent = "New note";
  saveNoteButton.textContent = "Save note";
  cancelEditButton.hidden = true;
}

function renderSession(session) {
  const nextUser = session?.user ?? null;
  const userChanged = currentUser?.id !== nextUser?.id;

  currentUser = nextUser;
  authPanel.hidden = Boolean(currentUser);
  notesPanel.hidden = !currentUser;
  signedInEmail.textContent = currentUser?.email ?? "";

  if (!currentUser) {
    notesRequestId += 1;
    notesList.replaceChildren();
    notesCount.textContent = "0";
    emptyState.hidden = false;
    resetNoteForm();
    return;
  }

  if (userChanged) {
    notesList.replaceChildren();
    notesCount.textContent = "0";
    emptyState.hidden = false;
    resetNoteForm();
    void loadNotes();
  }
}

function makeButton(label, className, onClick) {
  const button = document.createElement("button");
  button.className = className;
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function renderNotes(notes) {
  notesList.replaceChildren();
  notesCount.textContent = String(notes.length);
  emptyState.hidden = notes.length > 0;

  for (const note of notes) {
    const item = document.createElement("li");
    const card = document.createElement("article");
    const title = document.createElement("h3");
    const body = document.createElement("p");
    const updated = document.createElement("time");
    const actions = document.createElement("div");

    card.className = "note-card";
    body.className = "note-body";
    updated.className = "note-meta";
    actions.className = "note-actions";

    title.textContent = note.title;
    body.textContent = note.body || "No details added.";
    updated.dateTime = note.updated_at;
    updated.textContent = `Updated ${new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(note.updated_at))}`;

    actions.append(
      makeButton("Edit", "button button-quiet", () => beginEdit(note)),
      makeButton("Delete", "button button-danger", () => {
        void deleteNote(note);
      }),
    );
    card.append(title, body, updated, actions);
    item.append(card);
    notesList.append(item);
  }
}

async function loadNotes() {
  const userId = currentUser?.id;
  if (!userId) {
    return;
  }

  const requestId = ++notesRequestId;
  showStatus("Loading your notes…");

  const { data, error } = await supabase
    .from("notes")
    .select("id, user_id, title, body, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    showStatus(`Could not load notes: ${error.message}`, "error");
    return;
  }

  if (!data) {
    showStatus("The notes service returned no data. Please try again.", "error");
    return;
  }

  if (requestId !== notesRequestId || currentUser?.id !== userId) {
    return;
  }

  renderNotes(data);
  showStatus(data.length === 0 ? "Your notes are ready." : "Notes loaded.", "success");
}

function beginEdit(note) {
  if (!currentUser || note.user_id !== currentUser.id) {
    showStatus("You can only edit your own notes.", "error");
    return;
  }

  editingNoteId = note.id;
  noteTitle.value = note.title;
  noteBody.value = note.body;
  editorTitle.textContent = "Edit note";
  saveNoteButton.textContent = "Save changes";
  cancelEditButton.hidden = false;
  noteTitle.focus();
}

async function createNote(title, body) {
  if (!currentUser) {
    showStatus("Sign in before creating a note.", "error");
    return;
  }

  const { error } = await supabase.from("notes").insert({
    user_id: currentUser.id,
    title,
    body,
  });

  if (error) {
    throw error;
  }

  resetNoteForm();
  showStatus("Note created.", "success");
  await loadNotes();
}

async function updateNote(title, body) {
  if (!currentUser || !editingNoteId) {
    showStatus("Select one of your notes to edit.", "error");
    return;
  }

  const { data, error } = await supabase
    .from("notes")
    .update({ title, body })
    .eq("id", editingNoteId)
    .eq("user_id", currentUser.id)
    .select("id");

  if (error) {
    throw error;
  }

  if (!data || data.length === 0) {
    showStatus("No note was updated. It may have been deleted; refresh and try again.", "error");
    return;
  }

  resetNoteForm();
  showStatus("Note updated.", "success");
  await loadNotes();
}

async function deleteNote(note) {
  if (!currentUser || note.user_id !== currentUser.id) {
    showStatus("You can only delete your own notes.", "error");
    return;
  }

  if (!window.confirm(`Delete “${note.title}”? This cannot be undone.`)) {
    return;
  }

  const { data, error } = await supabase
    .from("notes")
    .delete()
    .eq("id", note.id)
    .eq("user_id", currentUser.id)
    .select("id");

  if (error) {
    showStatus(`Could not delete the note: ${error.message}`, "error");
    return;
  }

  if (!data || data.length === 0) {
    showStatus("No note was deleted. It may already be gone; refresh and try again.", "error");
    return;
  }

  if (editingNoteId === note.id) {
    resetNoteForm();
  }

  showStatus("Note deleted.", "success");
  await loadNotes();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!loginForm.reportValidity()) {
    return;
  }

  const formData = new FormData(loginForm);
  const email = String(formData.get("email")).trim();
  const password = String(formData.get("password"));
  setBusy(loginForm, true);

  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      throw error;
    }
    loginForm.reset();
    showStatus("Signed in.", "success");
  } catch (error) {
    showStatus(`Could not sign in: ${errorText(error)}`, "error");
  } finally {
    setBusy(loginForm, false);
  }
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!signupForm.reportValidity()) {
    return;
  }

  const formData = new FormData(signupForm);
  const email = String(formData.get("email")).trim();
  const password = String(formData.get("password"));
  setBusy(signupForm, true);

  try {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      throw error;
    }

    signupForm.reset();
    if (data.session) {
      showStatus("Account created. You are signed in.", "success");
    } else {
      showStatus(
        "Account request received. If email confirmation is enabled, check your inbox before signing in.",
        "success",
      );
    }
  } catch (error) {
    showStatus(`Could not create the account: ${errorText(error)}`, "error");
  } finally {
    setBusy(signupForm, false);
  }
});

signoutButton.addEventListener("click", async () => {
  signoutButton.disabled = true;
  try {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      throw error;
    }
    showStatus("Signed out of this browser session.", "success");
  } catch (error) {
    showStatus(`Could not sign out: ${errorText(error)}`, "error");
  } finally {
    signoutButton.disabled = false;
  }
});

noteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!noteForm.reportValidity()) {
    return;
  }

  const title = noteTitle.value.trim();
  const body = noteBody.value;
  if (!title) {
    noteTitle.setCustomValidity("Enter a title for this note.");
    noteTitle.reportValidity();
    noteTitle.setCustomValidity("");
    return;
  }

  setBusy(noteForm, true);
  try {
    if (editingNoteId) {
      await updateNote(title, body);
    } else {
      await createNote(title, body);
    }
  } catch (error) {
    showStatus(`Could not save the note: ${errorText(error)}`, "error");
  } finally {
    setBusy(noteForm, false);
  }
});

cancelEditButton.addEventListener("click", () => {
  resetNoteForm();
  showStatus("Edit cancelled.");
});

supabase.auth.onAuthStateChange((event, session) => {
  queueMicrotask(() => {
    renderSession(session);
    if (event === "SIGNED_IN") {
      showStatus("Signed in.", "success");
    } else if (event === "SIGNED_OUT") {
      showStatus("Signed out of this browser session.", "success");
    }
  });
});

async function restoreSession() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      throw error;
    }
    renderSession(data.session);
  } catch (error) {
    showStatus(`Could not restore your session: ${errorText(error)}`, "error");
  }
}

void restoreSession();
