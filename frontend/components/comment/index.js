import "./smiles";

// 评论表单只在有表单的页面加载；说说卡片的评论区在展开时自己挂载
_iro.hooks.onPageLoaded(async () => {
    if (!document.querySelector("#respond.comment-respond")) return;

    const { mountCommentForm } = await import("./form");
    mountCommentForm(document);
});
