import { createApp } from "vue";

let smilesApp = null;
let smilesSlot = null;
let mounting = null;

export function unmountSmiles() {
    mounting = null;

    smilesApp?.unmount();
    smilesApp = null;

    smilesSlot?.remove();
    smilesSlot = null;
}

export async function mountSmiles() {
    if (smilesApp || !document.getElementById("emotion-toggle")) return;
    if (mounting) return mounting;

    mounting = (async () => {
        const { default: Smiles } = await import("./Smiles.vue");

        // 动态导入期间面板可能已经被关掉了，开关不在就别再挂
        if (smilesApp || !document.getElementById("emotion-toggle")) return;

        smilesSlot = document.createElement("div");
        smilesSlot.id = "iro-smiles-slot";
        document.body.appendChild(smilesSlot);

        smilesApp = createApp(Smiles);
        smilesApp.mount(smilesSlot);

        _iro.hooks["pjax:success"].add(unmountSmiles, { once: true });
    })();

    try {
        await mounting;
    } finally {
        mounting = null;
    }
}

_iro.hooks.onPageLoaded(mountSmiles);
