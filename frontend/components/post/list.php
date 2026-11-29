<?php global $iro_only_template; ?>

<?php if (!$iro_only_template): ?>
    <div
        class="post-list"
        data-pagination="<?= esc_attr(iro_pagination_mode()) ?>"
        style="
            --post-card-border-radius: <?= iro_opt("post_card_design")["card_radius"] ?? 0.7 ?>rem;
            --post-card-meta-border-radius: <?= iro_opt("post_card_design")["meta_radius"] ?? 0.3 ?>rem;
            --post-card-title-border-radius: <?= iro_opt("post_card_design")["title_radius"] ?? 0.3 ?>rem;
            --post-card-title-font-size: <?= iro_opt("post_card_design")["title_font_size"] ?? 1.2 ?>rem;
        ">
    <?php endif; ?>
    <?php if (have_posts()): ?>
        <?php while (have_posts()) : the_post(); ?>
            <?php
            if (get_post_type() === 'shuoshuo') :
                require get_theme_file_path('/frontend/components/shuoshuo/card.php');
            elseif (!has_post_thumbnail()&&iro_opt("post_card_image")=="only_feather_image") :
                require get_theme_file_path('/frontend/components/post/card/simple.php');
            elseif (iro_opt('post_card_with_image_design') === 'ticket') :
                require get_theme_file_path('/frontend/components/post/card/ticket.php');
            else :
                require get_theme_file_path('/frontend/components/post/card/with_image.php');
            endif;
            ?>
        <?php endwhile; ?>
        <?php iro_post_pagination(); ?>
    <?php else: ?>
        <div v-else class="empty-state">
            <i class="fa-icon-solid fa-inbox"></i>
            <p><?= __("暂时还没有内容哦。",'sakurairo') ?></p>
        </div>
    <?php endif; ?>
    <?php if (!$iro_only_template): ?>
    </div>
<?php endif; ?>