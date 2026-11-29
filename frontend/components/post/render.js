import { HLJS_LANGUAGES } from "../../hljs-languages";

// 全局存储当前 zoom 实例
let zoomInstance = null;

// 正文容器：文章正文与说说正文共用同一套增强
// 注意逗号分隔的两个选择器不能拼成前缀，否则会匹配到 .post-content 本身
const ZOOM_LINK_SELECTOR = ".post-content a, .shuoshuo-body a";
const CODE_BLOCK_SELECTOR = ".post-content pre, .shuoshuo-body pre";

function collectZoomImages(root) {
    const images = [];

    root.querySelectorAll(ZOOM_LINK_SELECTOR).forEach((a) => {
        // 防止误伤某些特殊结构
        if (a.children.length !== 1 || a.children[0].tagName !== "IMG") {
            return;
        }
        const img = a.querySelector("img");
        if (!img) {
            return;
        }
        // AJAX 插入的卡片会重复增强，已经把链接标记过的跳过
        if (a.dataset.zoomBound !== "1") {
            a.dataset.zoomBound = "1";
            a.addEventListener("click", (e) => {
                e.preventDefault();
            });
            // 阻止swup跳转
            a.classList.add("no-pjax");
            img.dataset.zoomable = "";
        }
        images.push(img);
    });

    return images;
}

// 初始化灯箱，可重复调用：新的图片追加到同一个实例上
async function initLightbox(root = document) {
    const images = collectZoomImages(root);
    if (!images.length) return;

    // medium-zoom 已打进启动 chunk，这里只控制初始化时机
    if (!zoomInstance) {
        const { default: mediumZoom } = await import("medium-zoom");
        await import("medium-zoom/dist/style.css");
        zoomInstance = mediumZoom([], {
            background: "rgba(0, 0, 0, 0.85)", // 深色背景
            margin: 24,
            scrollOffset: 0,
        });
    }

    zoomInstance.attach(images);
}

const COPY_ICON_SVG = /* html */ `
<i class="fa-icon-regular fa-clipboard"></i>
`;

// 与古腾堡代码块共用同一份语言表，这里只取 value 当自动识别的候选集。
// 不传候选集时 hljs 会拿全部 193 种语言逐个尝试
const AUTO_LANGUAGES = HLJS_LANGUAGES.map(({ value }) => value);

// 处理pre标签
function enhanceCodeBlock(pre, hljs) {
    // 防止重复处理
    if (pre.dataset.enhanced === "1") return;
    pre.dataset.enhanced = "1";

    const code = pre.querySelector("code");
    if (!code) return;

    //高亮
    if (!code.dataset.highlighted) {
        const langMatch = code.className.match(/language-([\w-]+)/);
        const lang = langMatch ? langMatch[1] : "";

        try {
            if (lang && hljs.getLanguage(lang)) {
                code.innerHTML = hljs.highlight(code.textContent, {
                    language: lang,
                }).value;
            } else {
                // 为空自动识别
                code.innerHTML = hljs.highlightAuto(
                    code.textContent,
                    AUTO_LANGUAGES,
                ).value;
            }
            code.dataset.highlighted = "1";
        } catch (e) {
            console.warn("代码高亮过程中出现异常:", e);
        }
    }

    // 类名和复制按钮
    pre.classList.add("code");

    if (pre.querySelector(".copy-button")) return;

    const button = document.createElement("button");
    button.className = "copy-button widget-button";
    button.type = "button";
    button.setAttribute("aria-label", _iro.i18n.t("复制代码"));
    button.innerHTML = COPY_ICON_SVG;

    button.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(code.textContent);
            _iro.message?.(_iro.i18n.t("代码已复制到剪贴板！"), "success");
            button.classList.add("copied");
            setTimeout(() => button.classList.remove("copied"), 1500);
        } catch (err) {
            console.error("剪贴板写入失败:", err);
            _iro.message?.(
                _iro.i18n.t("复制失败，请检查剪贴板相关权限"),
                "error",
            );
        }
    });

    pre.insertBefore(button, pre.firstChild);
}

async function initCodeHighlight(root = document) {
    const codeBlocks = root.querySelectorAll(CODE_BLOCK_SELECTOR);
    if (!codeBlocks.length) return;

    // highlight.js 全量包体积很大，只有页面上真的有代码块时才加载
    const { default: hljs } = await import("highlight.js");
    codeBlocks.forEach((pre) => enhanceCodeBlock(pre, hljs));
}

/** 给指定范围内的正文补齐灯箱与代码高亮；AJAX 插入内容后可以重复调用 */
export function enhanceContent(root = document) {
    if (_iro.config.lightbox == "medium_zoom") {
        void initLightbox(root);
    }
    if (_iro.config.code_highlight) {
        void initCodeHighlight(root);
    }
}

_iro.hooks.onPageLoaded(() => {
    enhanceContent(document);
});

// 旧页面的图片会随着 DOM 一起丢掉，实例留着只会指向游离节点
_iro.hooks["pjax:start"].add(() => {
    zoomInstance?.detach();
    zoomInstance = null;
});
