<?php
function iro_render_page_header(): void
{
?>
    <header class="page-header shuoshuo-header">
        <?php iro_content_container_start() ?>
        <h1><?= esc_html(post_type_archive_title('', false)) ?></h1>
        <p class="shuoshuo-header-eyebrow">
            <i class="fa-icon-solid fa-quote-left"></i>
            <?= __("记录此刻", "sakurairo") ?>
            <i class="fa-icon-solid fa-quote-right"></i>
        </p>
        <p class="shuoshuo-header-count">
            <?php printf(esc_html__("共 %s 条说说", "sakurairo"), esc_html(number_format_i18n((int) ($GLOBALS['wp_query']->found_posts ?? 0)))); ?>
        </p>
        <?php iro_content_container_end() ?>
    </header>
<?php
}

function iro_render_page_content(): void
{
    iro_content_container_start(['class' => 'page-shuoshuo']);
    require_once get_theme_file_path('/frontend/components/post/list.php');
    iro_content_container_end();
}
