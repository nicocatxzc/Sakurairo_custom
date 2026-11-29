import { checkEmail } from "../../app/utils/check";
import md5 from "md5";
import POWERMODE from "activate-power-mode";

/**
 * 挂载一份评论表单的交互，返回销毁函数。
 *
 * 评论表单的 id 是 WordPress 写死的（#respond、#commentform、#comment…），一份页面里
 * 只能有一个实例在跑，所以卡片评论区靠「同一时间只展开一个面板 + 关闭时销毁」来复用。
 */
export function mountCommentForm(
    root: ParentNode = document,
    options: { onSubmitted?: (result: any) => void } = {},
): () => void {
    const commentForm = root.querySelector(
        "#respond.comment-respond",
    ) as HTMLElement | null;
    if (!commentForm) return () => {};

    const form = commentForm.querySelector("#commentform") as HTMLFormElement | null;
    const textarea = commentForm.querySelector(
        "#comment",
    ) as HTMLTextAreaElement | null;
    const commentList = root.querySelector(".comment-list") as HTMLElement | null;
    const replyContext = commentForm.querySelector(
        "#reply-context",
    ) as HTMLSpanElement | null;
    const commentParent = commentForm.querySelector(
        "#comment_parent",
    ) as HTMLInputElement | null;

    if (!form || !textarea || !commentList) return () => {};

    const controller = new AbortController();
    const { signal } = controller;

    // 未登录时表单里没有头像，取不到就跳过，别让后面的监听全部失效
    const avatar = commentForm.querySelector(
        ".avatar",
    ) as HTMLImageElement | null;
    const email = commentForm.querySelector(
        "#email",
    ) as HTMLInputElement | null;

    if (avatar && email) {
        const originAvatar = avatar.src;

        email.addEventListener(
            "change",
            () => {
                if (!checkEmail(email.value)) {
                    avatar.src = originAvatar;
                    return;
                }
                const gravatar =
                    "https://gravatar.com/avatar/" +
                    md5(email.value) +
                    ".jpg?s=" +
                    80 +
                    "&d=mm";
                avatar.src = gravatar;
            },
            { signal },
        );
    }

    POWERMODE.colorful = true;
    POWERMODE.shake = false;
    textarea.addEventListener("input", POWERMODE, { signal });

    // 回复目标
    let replyTarget: any = {};

    function setReplyTarget(id: string, name: string) {
        replyTarget = {
            id: String(id),
            name: String(name),
        };

        if (replyContext) {
            replyContext.hidden = false;

            replyContext.innerHTML = /* html */ `
                <span class="reply">
                    正在回复给
                    <a
                        class="reply-target"
                        href="#comment-${escapeHtml(replyTarget.id)}"
                    >
                        @${escapeHtml(replyTarget.name)}
                    </a>
                    <a
                        href="#"
                        class="cancel-reply"
                    >
                        取消回复?
                    </a>
                </span>
            `;
        }

        if (commentParent) {
            commentParent.value = replyTarget.id;
        }

        textarea.focus();
    }

    function clearReplyTarget() {
        replyTarget = {};

        if (replyContext) {
            replyContext.hidden = true;
            replyContext.innerHTML = "";
        }

        // 默认顶级评论
        if (commentParent) {
            commentParent.value = "0";
        }
    }

    // 防止 author/comment 等内容被当成 HTML 注入
    function escapeHtml(value: string) {
        const div = document.createElement("div");
        div.textContent = value ?? "";
        return div.innerHTML;
    }

    // 监听回复点击
    commentList.addEventListener(
        "click",
        (event) => {
            const replyButton = (
                event.target as HTMLElement | null
            )?.closest<HTMLElement>(".reply-button");

            if (!replyButton || !commentList.contains(replyButton)) {
                return;
            }

            event.preventDefault();

            const commentId = replyButton.dataset.commentid;
            const commentAuthor = replyButton.dataset.commentauthor;

            if (!commentId) {
                return;
            }

            setReplyTarget(commentId, commentAuthor || "");
        },
        { signal },
    );

    // 取消回复
    replyContext?.addEventListener(
        "click",
        (event) => {
            const cancelButton = (
                event.target as HTMLElement | null
            )?.closest<HTMLElement>(".cancel-reply");

            if (!cancelButton) {
                return;
            }

            event.preventDefault();

            clearReplyTarget();
            textarea.focus();
        },
        { signal },
    );

    //表单提交

    form.addEventListener(
        "submit",
        async (event) => {
            event.preventDefault();

            // 收集所有数据
            const formData = new FormData(form);

            // 这些字段在下方手动映射，不能按原名直接提交（author 在 REST 里是用户 ID）
            const mappedFields = [
                "author",
                "email",
                "url",
                "comment",
                "comment_post_ID",
                "comment_parent",
                "captcha_id",
                "captcha_text",
            ];

            const requestData: any = {
                /**
                 * 未手动收集的字段按原名扁平提交
                 * （_wp_unfiltered_html_comment、enable_markdown 等）
                 */
                ...Object.fromEntries(
                    [...formData.entries()].filter(
                        ([name]) => !mappedFields.includes(name),
                    ),
                ),

                author_name: formData.get("author") || "",
                author_email: formData.get("email") || "",
                author_url: formData.get("url") || "",
                content: formData.get("comment") || "",
                post: Number(formData.get("comment_post_ID") || 0),
                parent: Number(formData.get("comment_parent") || 0),

                /**
                 * 验证码字段
                 */
                captcha_id: formData.get("captcha_id") || "",
                captcha_text: formData.get("captcha_text") || "",
            };

            /**
             * 基础校验
             */
            if (!requestData.post) {
                _iro.message("找不到评论上下文，请刷新重试", "error");
                return;
            }

            if (!requestData.content.trim()) {
                _iro.message("评论不能为空", "warning");
                textarea.focus();
                return;
            }

            /**
             * 防止重复提交
             */
            const submitButton = form.querySelector(
                "#submit",
            ) as HTMLButtonElement | null;

            if (submitButton) {
                submitButton.disabled = true;
                submitButton.dataset.oldValue = submitButton.value;
                submitButton.value = "提交中…";
            }

            try {
                const headers: Record<string, string> = {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                };

                /**
                 * 带 cookie 的 REST 请求必须回传 wp_rest nonce：内核 rest_cookie_check_errors() 拿不到
                 * nonce 时会直接 wp_set_current_user(0)，已登录用户在接口里就成了游客——作者信息填不进去、
                 * 验证码也照旧要求。空 nonce 会撞 rest_cookie_invalid_nonce，所以判空再带。
                 */
                if (_iro.config?.nonce) {
                    headers["X-WP-Nonce"] = _iro.config.nonce;
                }

                const response = await fetch(form.action, {
                    method: "POST",
                    credentials: "same-origin",

                    headers,

                    body: JSON.stringify(requestData),
                });

                const result = await response.json();

                if (!response.ok) {
                    // 验证码已被服务端作废时旧 id 不再可用
                    if (result?.data?.refresh) {
                        document.dispatchEvent(
                            new CustomEvent("captcha:refresh", { detail: {} }),
                        );
                    }

                    throw new Error(
                        result?.message || result?.msg || "评论提交失败。",
                    );
                }

                if (!result.rendered) {
                    throw new Error("服务器没有返回 rendered 评论内容。");
                }

                insertRenderedComment(result.rendered);

                textarea.value = "";

                clearReplyTarget();
                document.dispatchEvent(
                    new CustomEvent("captcha:refresh", { detail: {} }),
                );

                options.onSubmitted?.(result);
            } catch (error: any) {
                console.error("[Comment]", error);

                _iro.message(error.message || "评论发送失败，请稍后再试", "error");
            } finally {
                if (submitButton) {
                    submitButton.disabled = false;
                    submitButton.value =
                        submitButton.dataset.oldValue || "发表评论";
                }
            }
        },
        { signal },
    );

    // ajax评论
    function insertRenderedComment(rendered: string) {
        const template = document.createElement("template");

        template.innerHTML = rendered.trim();

        const commentElement = template.content.firstElementChild;

        if (!commentElement) {
            throw new Error("rendered 评论 HTML 无效。");
        }

        /**
         * 如果当前是回复某条评论：
         * 插到目标评论后面。
         *
         * 否则：
         * 默认插到列表最前面。
         */
        if (replyTarget.id) {
            const target = root.querySelector(
                `#comment-${replyTarget.id}`,
            );

            if (target) {
                target.insertAdjacentElement("afterend", commentElement);
            } else {
                commentList.prepend(commentElement);
            }
        } else {
            commentList.prepend(commentElement);
        }

        // 滚动到目标评论
        commentElement.scrollIntoView({
            behavior: "smooth",
            block: "center",
        });
    }

    return () => controller.abort();
}
