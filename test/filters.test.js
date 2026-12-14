import { test } from "node:test";
import assert from "node:assert/strict";
import { isNonEnglish, findBlockedLink, findBannedWord } from "../src/filters.js";

test("English-only accepts neutral content", () => {
  for (const s of ["hello there", "😂🔥 123 !!!", "<@123> <#456> <:pepe:789>", "¯\\_(ツ)_/¯",
    "https://ar.wikipedia.org/wiki/مرحبا", "that café is nice", "no me gusta", "π is 3.14", "𝓱𝓮𝓵𝓵𝓸"]) {
    assert.equal(isNonEnglish(s), false, s);
  }
});

test("English-only rejects other languages", () => {
  for (const s of ["مرحبا كيف الحال", "привет", "你好", "hola que tal", "bonjour je suis ici"]) {
    assert.equal(isNonEnglish(s), true, s);
  }
});

test("link allowlist", () => {
  const allow = ["youtube.com"];
  assert.equal(findBlockedLink("https://www.youtube.com/watch?v=1 i use node.js", allow), undefined);
  for (const s of ["discord.gg/abc", "https://youtube.com@evil.com", "youtube.com.evil.net/x"]) {
    assert.ok(findBlockedLink(s, allow), s);
  }
});

test("banned words match whole words only", () => {
  assert.ok(findBannedWord("you BAD\u200Bword!", ["badword"]));
  assert.equal(findBannedWord("classic", ["ass"]), undefined);
});
