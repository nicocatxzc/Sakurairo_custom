<?php
$shuoshuo_id = get_the_ID();
$shuoshuo_title = trim(get_the_title());

// emotion 存的是 FontAwesome 的十六进制码位：私用区码位没有可用的字体，
// 只留背景色，其余码位（含 emoji）直接输出字符
$emotion_code = strtolower(ltrim((string) get_post_meta($shuoshuo_id, 'emotion', true), '\\'));
$emotion_char = '';
if (preg_match('/^[0-9a-f]{4,6}$/', $emotion_code) && hexdec($emotion_code) <= 0x10ffff) {
    $emotion_point = hexdec($emotion_code);
    if ($emotion_point < 0xe000 || $emotion_point > 0xf8ff) {
        $emotion_char = html_entity_decode('&#x' . $emotion_code . ';', ENT_NOQUOTES, 'UTF-8');
    }
}
$emotion_color = (string) get_post_meta($shuoshuo_id, 'emotion_color', true);
$emotion_style = $emotion_color === '' ? '' : safecss_filter_attr('background-color: ' . $emotion_color);
?>
<article id="shuoshuo-<?= $shuoshuo_id ?>" class="shuoshuo-card">
    <header class="shuoshuo-meta">
        <a
            class="shuoshuo-avatar"
            href="<?= esc_url(get_author_posts_url((int) get_the_author_meta('ID'))) ?>"
            aria-label="<?= esc_attr(get_the_author()) ?>">
            <?= get_avatar((int) get_the_author_meta('ID'), 48, '', get_the_author(), ['loading' => 'lazy']) ?>
            <?php if ($emotion_char !== '' || $emotion_color !== ''): ?>
                <span class="shuoshuo-avatar-badge" style="<?= esc_attr($emotion_style) ?>" aria-hidden="true"><?= esc_html($emotion_char) ?></span>
            <?php endif; ?>
        </a>
        <div class="shuoshuo-author-line">
            <a class="shuoshuo-author" href="<?= esc_url(get_author_posts_url((int) get_the_author_meta('ID'))) ?>"><?= esc_html(get_the_author()) ?></a>
            <a class="shuoshuo-time" href="<?= esc_url(get_permalink()) ?>">
                <time datetime="<?= esc_attr(get_the_date('c')) ?>"><?= esc_html(get_the_date() . ' · ' . get_the_time()) ?></time>
            </a>
        </div>
    </header>

    <?php if ($shuoshuo_title !== ''): ?>
        <h2 class="shuoshuo-title">
            <a href="<?= esc_url(get_permalink()) ?>"><?= esc_html($shuoshuo_title) ?></a>
        </h2>
    <?php endif; ?>

    <div class="shuoshuo-body"><?= apply_filters('the_content', get_the_content()) ?></div>

    <?php if (iro_opt('shuoshuo_show_actions', true)): ?>
        <footer class="shuoshuo-actions">
            <button
                type="button"
                class="shuoshuo-comments-toggle widget-button"
                data-shuoshuo-comments="<?= $shuoshuo_id ?>"
                data-shuoshuo-permalink="<?= esc_url(get_permalink()) ?>"
                aria-expanded="false"
                aria-controls="shuoshuo-comments-<?= $shuoshuo_id ?>">
                <i class="fa-icon-solid fa-comment"></i>
                <span><?= __("评论", "sakurairo") ?></span>
                <span class="shuoshuo-comment-count"><?= (int) get_comments_number() ?></span>
            </button>
            <a class="shuoshuo-permalink" href="<?= esc_url(get_permalink()) ?>" aria-label="<?= esc_attr__("查看这条说说", "sakurairo") ?>">
                <i class="fa-icon-solid fa-angle-right"></i>
            </a>
            <?php if (current_user_can('edit_post', $shuoshuo_id)): ?>
                <a class="shuoshuo-edit no-pjax" href="<?= esc_url((string) get_edit_post_link($shuoshuo_id)) ?>">
                    <i class="fa-icon-solid fa-pen-to-square"></i>
                    <?= __("编辑", "sakurairo") ?>
                </a>
            <?php endif; ?>
        </footer>
    <?php endif; ?>

    <section
        class="shuoshuo-panel"
        id="shuoshuo-comments-<?= $shuoshuo_id ?>"
        aria-label="<?= esc_attr__("说说评论", "sakurairo") ?>"
        hidden></section>

    <noscript>
        <p class="shuoshuo-noscript">
            <a href="<?= esc_url(get_permalink() . '#comments') ?>"><?= __("查看及发表评论", "sakurairo") ?></a>
        </p>
    </noscript>
</article>
