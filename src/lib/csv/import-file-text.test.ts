import assert from "node:assert/strict";
import { describe, test } from "node:test";
import * as XLSX from "xlsx";
import {
  decodeCsvBuffer,
  isExcelLike,
  workbookBufferToPlainText,
} from "./import-file-text";

describe("isExcelLike", () => {
  test("reconnaît les extensions et types Excel", () => {
    assert.equal(isExcelLike("export.XLSX", ""), true);
    assert.equal(isExcelLike("export.xls", ""), true);
    assert.equal(
      isExcelLike(
        "export.bin",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ),
      true,
    );
  });

  test("laisse passer un CSV", () => {
    assert.equal(isExcelLike("historique.csv", "text/csv"), false);
  });
});

describe("decodeCsvBuffer", () => {
  test("décode l'UTF-8 avec accents", () => {
    const buffer = new TextEncoder().encode("Symbole;Quantité\nBCE;10\n").buffer as ArrayBuffer;
    assert.equal(decodeCsvBuffer(buffer), "Symbole;Quantité\nBCE;10\n");
  });

  test("repli windows-1252 quand l'UTF-8 strict échoue", () => {
    // 0xE9 = « é » en windows-1252, séquence UTF-8 invalide.
    const buffer = new Uint8Array([0x51, 0x75, 0x61, 0x6e, 0x74, 0xe9]).buffer as ArrayBuffer;
    assert.equal(decodeCsvBuffer(buffer), "Quanté");
  });
});

describe("workbookBufferToPlainText", () => {
  test("lit la première feuille seulement, en CSV point-virgule", () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.aoa_to_sheet([
        ["Compte", "Symbole", "Quantité"],
        ["REER", "BCE", 10],
      ]),
      "Historique",
    );
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Autre"]]), "Ignorée");
    const buffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const text = workbookBufferToPlainText(buffer);
    assert.match(text, /Compte;Symbole;Quantité/);
    assert.match(text, /REER;BCE;10/);
    assert.doesNotMatch(text, /Autre/);
  });

  test("fichier illisible → erreur explicite", () => {
    // Signature ZIP (`PK\x03\x04`) suivie d'octets invalides : SheetJS lève « Unsupported ZIP file ».
    const corruptZip = new Uint8Array([
      0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 9, 9,
    ]).buffer as ArrayBuffer;
    assert.throws(
      () => workbookBufferToPlainText(corruptZip),
      /Impossible de lire ce fichier Excel/,
    );
  });
});
