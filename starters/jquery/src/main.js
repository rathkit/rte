import $ from "jquery";
import "@rathkit/rte-element/define";
import { install } from "@rathkit/rte-jquery";
import "./styles.css";

install($);

const $editor = $("#editor").rteEditor({ label: "Body", html: "<p>Start here</p>" });
const show = (html) => $("#html").text(html);

show($editor.rteEditor("html"));
// rte:change comes after each edit, with the HTML.
$editor.on("rte:change", (_event, html) => show(html));
