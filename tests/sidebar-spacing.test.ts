import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
const read=(p:string)=>readFileSync(join(process.cwd(),p),"utf8");
test("sidebar admin: head, logo, CTA selaras",()=>{
 const css=read("app/admin/admin.css");
 assert.ok(css.includes("padding: 1.25rem 1rem 1rem;"));
 assert.ok(css.includes(".admin-sidebar-head { gap: 0.75rem; min-height: 44px; margin-bottom: 1rem !important;"));
 assert.ok(css.includes("margin: 0 0.125rem 1rem;"));
 assert.ok(css.includes("width: min(300px, 86vw) !important;"));
});
test("sidebar member: brand dan CTA selaras admin",()=>{
 const css=read("app/dashboard/member.module.css");
 assert.ok(css.includes("padding: 2px 6px 14px;"));
 assert.ok(css.includes("font-family: var(--font-fraunces), Georgia, serif;"));
 assert.ok(css.includes("margin: 12px 2px 8px;"));
 assert.ok(css.includes("padding: 8px 12px 10px;"));
});
