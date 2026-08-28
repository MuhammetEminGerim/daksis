import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pageNames = [
    "index.html",
    "biz-kimiz.html",
    "hizmetlerimiz.html",
    "iletisim.html",
];

const pages = await Promise.all(
    pageNames.map(async (pageName) => ({
        name: pageName,
        source: await readFile(resolve(projectRoot, pageName), "utf8"),
    })),
);

function countMatches(source, pattern) {
    return [...source.matchAll(pattern)].length;
}

test("ana sayfalardaki style etiketleri dengelidir", () => {
    for (const page of pages) {
        const openingCount = countMatches(page.source, /<style(?:\s[^>]*)?>/gi);
        const closingCount = countMatches(page.source, /<\/style>/gi);

        assert.equal(
            closingCount,
            openingCount,
            `${page.name}: style açılış ve kapanış sayısı eşit olmalı`,
        );
    }
});

test("ana sayfalardaki satır içi JavaScript sözdizimi geçerlidir", () => {
    for (const page of pages) {
        const inlineScripts = [...page.source.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];

        for (const [index, scriptMatch] of inlineScripts.entries()) {
            assert.doesNotThrow(
                () => new Script(scriptMatch[1]),
                `${page.name}: ${index + 1}. satır içi script geçersiz`,
            );
        }
    }
});

test("aynı sayfadaki klasik scriptler global tanım çakışması oluşturmaz", () => {
    for (const page of pages) {
        const combinedScripts = [...page.source.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
            .map((scriptMatch) => scriptMatch[1])
            .join("\n");

        assert.doesNotThrow(
            () => new Script(combinedScripts),
            `${page.name}: scriptler arasında global tanım çakışması var`,
        );
    }
});

test("ana sayfalarda yinelenen id bulunmaz", () => {
    for (const page of pages) {
        const ids = [...page.source.matchAll(/\bid=["']([^"']+)["']/gi)].map(
            (match) => match[1],
        );
        const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);

        assert.deepEqual(
            [...new Set(duplicateIds)],
            [],
            `${page.name}: yinelenen id bulundu`,
        );
    }
});

test("ana sayfalardaki yerel dosya referansları mevcuttur", async () => {
    const referencePattern = /(?:href|src)=["']([^"']+)["']|url\(["']?([^"')]+)["']?\)/gi;

    for (const page of pages) {
        const references = [...page.source.matchAll(referencePattern)]
            .map((match) => match[1] ?? match[2])
            .filter((reference) =>
                reference &&
                !reference.startsWith("#") &&
                !reference.startsWith("data:") &&
                !reference.startsWith("http:") &&
                !reference.startsWith("https:") &&
                !reference.startsWith("mailto:") &&
                !reference.startsWith("tel:") &&
                !reference.startsWith("javascript:")
            )
            .map((reference) => reference.split(/[?#]/, 1)[0]);

        for (const reference of new Set(references)) {
            await assert.doesNotReject(
                access(resolve(projectRoot, reference)),
                `${page.name}: yerel referans bulunamadı: ${reference}`,
            );
        }
    }
});

test("hizmetler sayfası ortak mobil menü değişkenlerini kullanır", () => {
    const servicesPage = pages.find((page) => page.name === "hizmetlerimiz.html");

    assert.ok(servicesPage, "hizmetler sayfası bulunamadı");
    assert.match(servicesPage.source, /const corpHamburger\s*=/);
    assert.match(servicesPage.source, /const corpMobileDropdown\s*=/);
    assert.doesNotMatch(servicesPage.source, /\bmobileDropdown\b|\bhamburgerBtn\b/);
});

test("iletişim formu talebi gerçek WhatsApp kanalına aktarır", () => {
    const contactPage = pages.find((page) => page.name === "iletisim.html");

    assert.ok(contactPage, "iletişim sayfası bulunamadı");
    assert.match(contactPage.source, /https:\/\/wa\.me\/905331430826\?text=/);
    assert.match(contactPage.source, /encodeURIComponent\(message\)/);
    assert.doesNotMatch(contactPage.source, /Talebiniz Başarıyla Alındı|ekibimize iletildi/);
});

test("yayında olmayan dil ve genel sosyal medya bağlantıları gösterilmez", () => {
    for (const page of pages) {
        assert.doesNotMatch(page.source, /data-lang=["']en["']/i, `${page.name}: hazır olmayan EN seçeneği var`);
        assert.doesNotMatch(page.source, /href=["']https:\/\/www\.(?:linkedin|instagram)\.com\/?["']/i, `${page.name}: genel sosyal medya bağlantısı var`);
    }
});

test("ana sayfalar mevcut marka görselini favicon olarak tanımlar", () => {
    for (const page of pages) {
        assert.match(
            page.source,
            /<link\s+rel=["']icon["']\s+href=["']images\/reallogo\.png["']\s*>/i,
            `${page.name}: favicon tanımı eksik`,
        );
    }
});

test("ana sayfalar doğrulanmış Instagram profilini kullanır", () => {
    for (const page of pages) {
        assert.match(
            page.source,
            /href=["']https:\/\/www\.instagram\.com\/daksismakinaotomasyon\/?["']/i,
            `${page.name}: Daksis Instagram bağlantısı eksik`,
        );
    }
});
