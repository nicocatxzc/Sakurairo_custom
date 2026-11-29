import axios from "axios";
import classicPagination from "../../app/utils/classicPagination";
import { mountSmiles, unmountSmiles } from "../comment/smiles";

// 评论表单的 id 是 WordPress 写死的，同一时间只能有一个面板在跑
let activePanel = null;

function closeActivePanel() {
    if (!activePanel) return;

    const { toggle, panel, dispose } = activePanel;
    activePanel = null;

    dispose();

    unmountSmiles();

    panel.hidden = true;
    panel.innerHTML = "";

    toggle.setAttribute("aria-expanded", "false");
    toggle.classList.remove("is-open");
    toggle.disabled = false;
}

function setPanelStatus(panel, html, isError = false) {
    panel.innerHTML = `<p class="shuoshuo-panel-status${isError ? " is-error" : ""}">${html}</p>`;
}

async function openPanel(toggle) {
    const card = toggle.closest(".shuoshuo-card");
    const panel = card?.querySelector(".shuoshuo-panel");
    const permalink = toggle.dataset.shuoshuoPermalink;

    if (!panel || !permalink) return;

    if (activePanel && activePanel.toggle === toggle) {
        closeActivePanel();
        return;
    }

    closeActivePanel();

    toggle.disabled = true;
    toggle.setAttribute("aria-expanded", "true");
    toggle.classList.add("is-open");
    panel.hidden = false;
    setPanelStatus(panel, "正在加载评论…");

    try {
        // 评论必须每次新鲜，不能走带缓存的 api 封装
        const response = await axios.get(permalink, {
            headers: { "X-Template-Part": "shuoshuo_comments" },
            params: { _: Date.now() },
        });

        panel.innerHTML = response.data;

        const commentList = panel.querySelector(".comment-list");
        if (commentList) {
            classicPagination(commentList, commentList, "comment_list");
        }

        // 评论表单只在真的展开面板时加载
        const { mountCommentForm } = await import("../comment/form");

        const dispose = mountCommentForm(panel, {
            onSubmitted: (result) => {
                if (result?.status !== "approved") return;

                const count = card.querySelector(".shuoshuo-comment-count");
                if (count) {
                    count.textContent = String(
                        Number(count.textContent || 0) + 1,
                    );
                }
            },
        });

        activePanel = { toggle, panel, dispose };

        // 表情面板的开关在评论表单里，页面加载时还不存在，注入面板后补挂
        await mountSmiles();

        // 面板是 AJAX 插入的，验证码要重新挂载
        if (panel.querySelector(".captcha")) {
            await import("../site/captcha/captcha");
            document.dispatchEvent(
                new CustomEvent("captcha:refresh", { detail: {} }),
            );
        }
    } catch (error) {
        console.error("[Shuoshuo]", error);

        setPanelStatus(
            panel,
            '<span>评论加载失败，请重试。</span> <button type="button" class="shuoshuo-panel-retry">重试</button>',
            true,
        );
    } finally {
        toggle.disabled = false;
    }
}

function onDocumentClick(event) {
    const target = event.target;

    const toggle = target.closest?.("[data-shuoshuo-comments]");
    if (toggle) {
        event.preventDefault();
        void openPanel(toggle);
        return;
    }

    const retry = target.closest?.(".shuoshuo-panel-retry");
    if (retry) {
        event.preventDefault();
        const card = retry.closest(".shuoshuo-card");
        const toggleButton = card?.querySelector("[data-shuoshuo-comments]");
        if (toggleButton) {
            void openPanel(toggleButton);
        }
    }
}

let bound = false;

function bindCommentPanels() {
    if (bound) return;
    bound = true;

    document.addEventListener("click", onDocumentClick);

    // 翻页离开前销毁面板，避免表单实例和验证码挂在已丢弃的 DOM 上
    _iro.hooks["pjax:start"].add(() => {
        closeActivePanel();
    });
}

_iro.hooks.onPageLoaded(bindCommentPanels);
