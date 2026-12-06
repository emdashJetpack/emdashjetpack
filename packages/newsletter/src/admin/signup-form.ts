import type { PluginContext } from "emdash/plugin";
import {
  NEWSLETTER_FRAGMENT,
  newsletterRoutePath,
  tokenPattern,
} from "../modules/subscription-links.js";

export function signupFormSnippet(ctx: PluginContext) {
  return `<div>
  <form method="post" action="${newsletterRoutePath(ctx, "subscribe-form")}" aria-label="Newsletter signup">
    <label>
      Email address (required)
      <input type="email" name="email" required maxlength="254" autocomplete="email">
    </label>
    <label hidden>
      Website
      <input name="website_url" autocomplete="off" tabindex="-1">
    </label>
    <button type="submit">Subscribe</button>
  </form>
  <form method="post" action="${newsletterRoutePath(ctx, "subscription-action")}" aria-label="Manage newsletter subscription" hidden>
    <input type="hidden" name="action">
    <input type="hidden" name="token">
    <button type="submit"></button>
  </form>
  <p role="status" tabindex="-1" hidden></p>
  <noscript>Enable JavaScript to confirm or unsubscribe from the newsletter and see the result of your request.</noscript>
</div>
<script type="text/javascript">
  (() => {
    const prefix = ${JSON.stringify(NEWSLETTER_FRAGMENT)};
    if (!location.hash.startsWith(prefix)) return;
    const box = document.currentScript.previousElementSibling;
    const params = new URLSearchParams(location.hash.slice(prefix.length));
    const action = params.get("action");
    const token = params.get("token");
    const messages = new Map([
      ["confirmed", "Your subscription is confirmed."],
      ["unsubscribed", "You have been unsubscribed."],
      ["invalid", "This newsletter link is invalid or has already been used."],
      ["signup-received", "If this address can subscribe, check your inbox for a confirmation email."],
      ["invalid-email", "Enter a valid email address and try again."],
      ["signup-unavailable", "Newsletter signup is temporarily unavailable. Please try again later."],
    ]);
    history.replaceState(history.state, "", location.pathname + location.search);
    if ((action === "confirm" || action === "unsubscribe") && ${tokenPattern}.test(token ?? "")) {
      const form = box.querySelector("form[hidden]");
      const button = form.querySelector("button");
      form.elements.namedItem("action").value = action;
      form.elements.namedItem("token").value = token;
      button.textContent = action === "confirm" ? "Confirm subscription" : "Unsubscribe";
      box.querySelector("form").hidden = true;
      form.hidden = false;
      button.focus();
      return;
    }
    const message = box.querySelector('[role="status"]');
    message.textContent = messages.get(params.get("result")) ?? messages.get("invalid");
    message.hidden = false;
    message.focus();
  })();
</script>`;
}
