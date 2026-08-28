import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pageSource = await readFile(
    new URL("../hizmetlerimiz.html", import.meta.url),
    "utf8",
);

function getRuleBody(selector) {
    const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const ruleMatch = pageSource.match(
        new RegExp(`${escapedSelector}\\s*\\{([\\s\\S]*?)\\}`),
    );

    assert.ok(ruleMatch, `${selector} CSS kuralı bulunamadı`);
    return ruleMatch[1];
}

test("kapalı carousel etiketi kartın merkezinde kalır", () => {
    const labelRule = getRuleBody(".slice-vertical-label");

    assert.match(labelRule, /top:\s*50%/);
    assert.match(labelRule, /bottom:\s*auto/);
    assert.match(
        labelRule,
        /transform:\s*translate\(-50%,\s*-50%\)\s*rotate\(-90deg\)/,
    );
});

test("açılan kartın içeriği genişleme başladıktan sonra görünür", () => {
    const hiddenContentRule = getRuleBody(".slice-expanded-content");
    const activeContentRule = getRuleBody(
        ".slice-card.active .slice-expanded-content",
    );

    assert.match(hiddenContentRule, /visibility:\s*hidden/);
    assert.match(hiddenContentRule, /transform:\s*translateY\(8px\)/);
    assert.match(activeContentRule, /visibility:\s*visible/);
    assert.match(
        activeContentRule,
        /transition-delay:\s*0\.30s,\s*0\.30s,\s*0s/,
    );
});

test("azaltılmış hareket tercihinde ana carousel geçişi korunur", () => {
    const reducedMotionBlock = pageSource.match(
        /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*?)\n\s*\}/,
    );

    assert.ok(reducedMotionBlock, "azaltılmış hareket kuralı bulunamadı");
    assert.doesNotMatch(reducedMotionBlock[1], /\.slice-card\s*,/);
    assert.doesNotMatch(reducedMotionBlock[1], /\.slice-expanded-content/);
    assert.match(reducedMotionBlock[1], /\.slice-bg-img/);
});
