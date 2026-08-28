import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

const pageSource = await readFile(
    new URL("../hizmetlerimiz.html", import.meta.url),
    "utf8",
);

function getRuleBody(selector) {
    return getRuleBodyFrom(pageSource, selector);
}

function getRuleBodyFrom(source, selector) {
    const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const ruleMatch = source.match(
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

test("mobil carousel kapalı kartları okunabilir bir akordeon olarak gösterir", () => {
    const mobileBlock = pageSource.match(
        /@media\s*\(max-width:\s*768px\)\s*\{([\s\S]*?)@media\s*\(prefers-reduced-motion/,
    );

    assert.ok(mobileBlock, "mobil carousel kuralları bulunamadı");

    const cardRule = getRuleBodyFrom(mobileBlock[1], ".slice-card");
    const activeCardRule = getRuleBodyFrom(
        mobileBlock[1],
        ".slice-card.active",
    );
    const labelRule = getRuleBodyFrom(
        mobileBlock[1],
        ".slice-vertical-label",
    );
    const hiddenContentRule = getRuleBodyFrom(
        mobileBlock[1],
        ".slice-expanded-content",
    );
    const activeContentRule = getRuleBodyFrom(
        mobileBlock[1],
        ".slice-card.active .slice-expanded-content",
    );

    assert.match(cardRule, /height:\s*144px/);
    assert.match(activeCardRule, /height:\s*420px/);
    assert.match(labelRule, /display:\s*block/);
    assert.match(labelRule, /transform:\s*none/);
    assert.match(hiddenContentRule, /visibility:\s*hidden\s*!important/);
    assert.match(activeContentRule, /visibility:\s*visible\s*!important/);
});

test("hizmet kartları optimize edilmiş WebP görsellerini kullanır", async () => {
    const imageNames = [
        "service_1.webp",
        "service_2.webp",
        "service_3.webp",
        "service_4.webp",
    ];

    for (const imageName of imageNames) {
        assert.match(pageSource, new RegExp(`images/${imageName}`));

        const imageStats = await stat(
            new URL(`../images/${imageName}`, import.meta.url),
        );
        assert.ok(
            imageStats.size < 500_000,
            `${imageName} web için 500 KB altında olmalı`,
        );
    }
});
