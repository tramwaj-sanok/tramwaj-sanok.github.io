import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-database.js";

export async function initAuthGuard(app, opts = {}) {
  const auth = getAuth(app);
  const db = getDatabase(app);

  const {
    authView,
    panelView,
    loginForm,
    emailInput,
    passwordInput,
    rememberInput,
    loginBtn,
    loginError,
    logoutBtn,
    defaultPersistMode = "session",
    onAuthenticated,
    onLoggedOut
  } = opts;

  try {
    const savedRemember = localStorage.getItem("srg_remember_device") === "1";
    const savedEmail = localStorage.getItem("srg_remembered_email") || "";
    if (rememberInput) rememberInput.checked = savedRemember;
    if (emailInput && savedRemember && savedEmail) emailInput.value = savedEmail;
  } catch (_) {}

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (loginError) loginError.textContent = "";
      if (loginBtn) loginBtn.disabled = true;

      const email = emailInput?.value.trim() || "";
      const password = passwordInput?.value || "";
      const remember = rememberInput ? Boolean(rememberInput.checked) : defaultPersistMode === "local";

      try {
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
        await signInWithEmailAndPassword(auth, email, password);
        if (passwordInput) passwordInput.value = "";
        try {
          if (remember) {
            localStorage.setItem("srg_remember_device", "1");
            localStorage.setItem("srg_remembered_email", email);
          } else {
            localStorage.removeItem("srg_remember_device");
            localStorage.removeItem("srg_remembered_email");
          }
        } catch (_) {}
      } catch (err) {
        if (loginError) {
          loginError.textContent = `Błąd logowania (${err?.code || "auth"}): ${err?.message || err}`;
        }
      } finally {
        if (loginBtn) loginBtn.disabled = false;
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await signOut(auth);
    });
  }

  return new Promise((resolve) => {
    let resolved = false;
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        if (authView) authView.style.display = "none";
        if (panelView) panelView.style.display = "grid";
        if (typeof onAuthenticated === "function") {
          try {
            await onAuthenticated(auth, db, user);
          } catch (err) {
            if (loginError) loginError.textContent = `Błąd panelu: ${err?.message || err}`;
          }
        }
      } else {
        if (panelView) panelView.style.display = "none";
        if (authView) authView.style.display = "grid";
        if (typeof onLoggedOut === "function") {
          try {
            await onLoggedOut();
          } catch (_) {}
        }
      }
      if (!resolved) {
        resolved = true;
        resolve();
      }
    });
  });
}
