
import test from "node:test";
import assert from "node:assert/strict";
import { remoteStorage } from "../campaigns/remoteStorage.js";

test("el módulo de almacenamiento se carga y conserva listar, guardar sesiones y traspasar PX", () => {
  for (const method of ["listCampaigns", "saveSession", "transferCharacterXp"]) {
    assert.equal(typeof remoteStorage[method], "function", method);
  }
});
