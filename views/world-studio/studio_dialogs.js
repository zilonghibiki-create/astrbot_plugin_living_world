// ---------- views/world-studio/studio_dialogs.js ----------
// 统一对话框助手：兼容无 allow-modals 的 iframe 沙箱环境
(function () {
  "use strict";

  function studioDialog(message, initialValue = "") {
    return new Promise(resolve => {
      const dialog = document.createElement("dialog");
      dialog.setAttribute("aria-label", "世界工坊");
      dialog.style.cssText = "width:min(560px,90vw);max-height:85vh;overflow:auto;padding:20px;border:1px solid var(--border,#e2dbd0);border-radius:12px;background:var(--panel,#f7f4ef);color:var(--text,#23201c)";
      
      const text = document.createElement("p");
      text.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 16px;line-height:1.6";
      text.textContent = String(message);
      
      const form = document.createElement("form");
      form.append(text);
      
      let field = null;
      if (initialValue !== "") {
        field = document.createElement("textarea");
        field.value = String(initialValue);
        field.readOnly = true;
        field.style.cssText = "width:100%;box-sizing:border-box;margin-bottom:12px;min-height:120px;font-family:inherit";
        field.rows = 8;
        form.append(field);
      }
      
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:8px;justify-content:flex-end";
      
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.className = "primary";
      submit.textContent = "关闭";
      actions.append(submit);
      
      form.append(actions);
      form.addEventListener("submit", event => {
        event.preventDefault();
        dialog.close();
      });
      
      dialog.addEventListener("close", () => {
        dialog.remove();
        resolve();
      }, { once: true });
      
      dialog.append(form);
      document.body.append(dialog);
      dialog.showModal();
      (field || submit).focus();
      if (field) field.select();
    });
  }

  function studioAlert(message) {
    return studioDialog(message);
  }

  function studioConfirm(message) {
    return new Promise(resolve => {
      const dialog = document.createElement("dialog");
      dialog.setAttribute("aria-label", "确认操作");
      dialog.style.cssText = "width:min(560px,90vw);max-height:85vh;overflow:auto;padding:20px;border:1px solid var(--border,#e2dbd0);border-radius:12px;background:var(--panel,#f7f4ef);color:var(--text,#23201c)";
      
      const text = document.createElement("p");
      text.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 16px;line-height:1.6";
      text.textContent = String(message);
      
      const form = document.createElement("form");
      form.append(text);
      
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:8px;justify-content:flex-end";
      
      let answer = false;
      
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "取消";
      cancel.addEventListener("click", () => dialog.close());
      actions.append(cancel);
      
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.className = "primary";
      submit.textContent = "确定";
      actions.append(submit);
      
      form.append(actions);
      form.addEventListener("submit", event => {
        event.preventDefault();
        answer = true;
        dialog.close();
      });
      
      dialog.addEventListener("close", () => {
        dialog.remove();
        resolve(answer);
      }, { once: true });
      
      dialog.append(form);
      document.body.append(dialog);
      dialog.showModal();
      cancel.focus();
    });
  }

  function studioPrompt(message, defaultValue = "") {
    return new Promise(resolve => {
      const dialog = document.createElement("dialog");
      dialog.setAttribute("aria-label", "输入");
      dialog.style.cssText = "width:min(560px,90vw);max-height:85vh;overflow:auto;padding:20px;border:1px solid var(--border,#e2dbd0);border-radius:12px;background:var(--panel,#f7f4ef);color:var(--text,#23201c)";
      
      const text = document.createElement("p");
      text.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 12px;line-height:1.6";
      text.textContent = String(message);
      
      const form = document.createElement("form");
      form.append(text);
      
      const field = document.createElement("input");
      field.type = "text";
      field.value = String(defaultValue);
      field.style.cssText = "width:100%;box-sizing:border-box;margin-bottom:12px;padding:6px 10px;border:1px solid var(--border,#e2dbd0);border-radius:6px";
      form.append(field);
      
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:8px;justify-content:flex-end";
      
      let answer = null;
      
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "取消";
      cancel.addEventListener("click", () => dialog.close());
      actions.append(cancel);
      
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.className = "primary";
      submit.textContent = "确定";
      actions.append(submit);
      
      form.append(actions);
      form.addEventListener("submit", event => {
        event.preventDefault();
        answer = field.value;
        dialog.close();
      });
      
      dialog.addEventListener("close", () => {
        dialog.remove();
        resolve(answer);
      }, { once: true });
      
      dialog.append(form);
      document.body.append(dialog);
      dialog.showModal();
      field.focus();
      field.select();
    });
  }

  window.studioAlert = studioAlert;
  window.studioConfirm = studioConfirm;
  window.studioPrompt = studioPrompt;
  window.studioDialog = studioDialog;
})();
