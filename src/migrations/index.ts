import * as migration_20260427_214127_initial_schema from './20260427_214127_initial_schema';
import * as migration_20260429_000000_add_customer_stripe_customer_id from './20260429_000000_add_customer_stripe_customer_id';
import * as migration_20260430_000000_add_blessings_network from './20260430_000000_add_blessings_network';
import * as migration_20260430_010000_add_blessings_network_owner_posts from './20260430_010000_add_blessings_network_owner_posts';
import * as migration_20260430_020000_add_order_owner_notification_sent_at from './20260430_020000_add_order_owner_notification_sent_at';
import * as migration_20260430_030000_add_flavor_rotations from './20260430_030000_add_flavor_rotations';
import * as migration_20260430_040000_add_product_poster_receipt_fields from './20260430_040000_add_product_poster_receipt_fields';
import * as migration_20260430_050000_add_email_verification_starts from './20260430_050000_add_email_verification_starts';
import * as migration_20260501_120000_optimistic_reviews_and_rotation_copy from './20260501_120000_optimistic_reviews_and_rotation_copy';
import * as migration_20260501_130000_add_manual_order_payments from './20260501_130000_add_manual_order_payments';
import * as migration_20260501_140000_remove_review_ratings from './20260501_140000_remove_review_ratings';
import * as migration_20260501_150000_add_review_social_visibility from './20260501_150000_add_review_social_visibility';
import * as migration_20260501_160000_add_review_extra_socials from './20260501_160000_add_review_extra_socials';
import * as migration_20260501_212728_add_page_content_globals from './20260501_212728_add_page_content_globals';
import * as migration_20260501_220000_add_community_notes from './20260501_220000_add_community_notes';
import * as migration_20260502_000000_add_site_pages from './20260502_000000_add_site_pages';
import * as migration_20260503_000000_add_feature_requests from './20260503_000000_add_feature_requests';
import * as migration_20260504_000000_default_disable_pages from './20260504_000000_default_disable_pages';
import * as migration_20260611_000000_add_store_settings_global from './20260611_000000_add_store_settings_global';
import * as migration_20260612_071216_snapshot_refresh from './20260612_071216_snapshot_refresh';
import * as migration_20260612_072715_add_in_person_manual_payment from './20260612_072715_add_in_person_manual_payment';
import * as migration_20260612_080233_add_order_lane_statuses from './20260612_080233_add_order_lane_statuses';
import * as migration_20260612_081254_add_order_customer_name from './20260612_081254_add_order_customer_name';
import * as migration_20260612_090000_backfill_order_customer_names from './20260612_090000_backfill_order_customer_names';
import * as migration_20260612_090026_add_customer_notification_sent_at from './20260612_090026_add_customer_notification_sent_at';
import * as migration_20260612_091709_add_announcements_global from './20260612_091709_add_announcements_global';
import * as migration_20260612_233122_add_product_individual_availability from './20260612_233122_add_product_individual_availability';
import * as migration_20260613_004258_add_product_mini_price from './20260613_004258_add_product_mini_price';
import * as migration_20260613_074909_add_product_flavor_selection from './20260613_074909_add_product_flavor_selection';
import * as migration_20260621_000000_add_both_payment_collection_mode from './20260621_000000_add_both_payment_collection_mode';
import * as migration_20260629_105210_add_about_nav_toggle from './20260629_105210_add_about_nav_toggle';
import * as migration_20260920_120000_add_announcement_pin_and_date from './20260920_120000_add_announcement_pin_and_date';
import * as migration_20260920_180000_add_announcement_archived from './20260920_180000_add_announcement_archived';
import * as migration_20260920_180000_add_customer_message_consent from './20260920_180000_add_customer_message_consent';
import * as migration_20260924_183438_add_flavor_votes from './20260924_183438_add_flavor_votes';
import * as migration_20260924_190000_add_bakery_updates from './20260924_190000_add_bakery_updates';
import * as migration_20260925_013001_relax_vote_pick_product from './20260925_013001_relax_vote_pick_product';
import * as migration_20260925_034500_add_store_settings_mailing_address from './20260925_034500_add_store_settings_mailing_address';
import * as migration_20260925_044709_add_flavor_poll_opens_at from './20260925_044709_add_flavor_poll_opens_at';
import * as migration_20260925_060000_add_bakery_update_templates from './20260925_060000_add_bakery_update_templates';
import * as migration_20260926_055420_flavor_nudges from './20260926_055420_flavor_nudges';
import * as migration_20261209_120000_add_review_order_link from './20261209_120000_add_review_order_link';
import * as migration_20261209_130000_add_review_rating from './20261209_130000_add_review_rating';
import * as migration_20261209_140000_add_review_photos from './20261209_140000_add_review_photos';
import * as migration_20261215_200000_add_blessing_boxes from './20261215_200000_add_blessing_boxes';
import * as migration_20261216_010000_add_flavor_ideas from './20261216_010000_add_flavor_ideas';

export const migrations = [
  {
    up: migration_20260427_214127_initial_schema.up,
    down: migration_20260427_214127_initial_schema.down,
    name: '20260427_214127_initial_schema',
  },
  {
    up: migration_20260429_000000_add_customer_stripe_customer_id.up,
    down: migration_20260429_000000_add_customer_stripe_customer_id.down,
    name: '20260429_000000_add_customer_stripe_customer_id',
  },
  {
    up: migration_20260430_000000_add_blessings_network.up,
    down: migration_20260430_000000_add_blessings_network.down,
    name: '20260430_000000_add_blessings_network',
  },
  {
    up: migration_20260430_010000_add_blessings_network_owner_posts.up,
    down: migration_20260430_010000_add_blessings_network_owner_posts.down,
    name: '20260430_010000_add_blessings_network_owner_posts',
  },
  {
    up: migration_20260430_020000_add_order_owner_notification_sent_at.up,
    down: migration_20260430_020000_add_order_owner_notification_sent_at.down,
    name: '20260430_020000_add_order_owner_notification_sent_at',
  },
  {
    up: migration_20260430_030000_add_flavor_rotations.up,
    down: migration_20260430_030000_add_flavor_rotations.down,
    name: '20260430_030000_add_flavor_rotations',
  },
  {
    up: migration_20260430_040000_add_product_poster_receipt_fields.up,
    down: migration_20260430_040000_add_product_poster_receipt_fields.down,
    name: '20260430_040000_add_product_poster_receipt_fields',
  },
  {
    up: migration_20260430_050000_add_email_verification_starts.up,
    down: migration_20260430_050000_add_email_verification_starts.down,
    name: '20260430_050000_add_email_verification_starts',
  },
  {
    up: migration_20260501_120000_optimistic_reviews_and_rotation_copy.up,
    down: migration_20260501_120000_optimistic_reviews_and_rotation_copy.down,
    name: '20260501_120000_optimistic_reviews_and_rotation_copy',
  },
  {
    up: migration_20260501_130000_add_manual_order_payments.up,
    down: migration_20260501_130000_add_manual_order_payments.down,
    name: '20260501_130000_add_manual_order_payments',
  },
  {
    up: migration_20260501_140000_remove_review_ratings.up,
    down: migration_20260501_140000_remove_review_ratings.down,
    name: '20260501_140000_remove_review_ratings',
  },
  {
    up: migration_20260501_150000_add_review_social_visibility.up,
    down: migration_20260501_150000_add_review_social_visibility.down,
    name: '20260501_150000_add_review_social_visibility',
  },
  {
    up: migration_20260501_160000_add_review_extra_socials.up,
    down: migration_20260501_160000_add_review_extra_socials.down,
    name: '20260501_160000_add_review_extra_socials',
  },
  {
    up: migration_20260501_212728_add_page_content_globals.up,
    down: migration_20260501_212728_add_page_content_globals.down,
    name: '20260501_212728_add_page_content_globals',
  },
  {
    up: migration_20260501_220000_add_community_notes.up,
    down: migration_20260501_220000_add_community_notes.down,
    name: '20260501_220000_add_community_notes',
  },
  {
    up: migration_20260502_000000_add_site_pages.up,
    down: migration_20260502_000000_add_site_pages.down,
    name: '20260502_000000_add_site_pages',
  },
  {
    up: migration_20260503_000000_add_feature_requests.up,
    down: migration_20260503_000000_add_feature_requests.down,
    name: '20260503_000000_add_feature_requests',
  },
  {
    up: migration_20260504_000000_default_disable_pages.up,
    down: migration_20260504_000000_default_disable_pages.down,
    name: '20260504_000000_default_disable_pages',
  },
  {
    up: migration_20260611_000000_add_store_settings_global.up,
    down: migration_20260611_000000_add_store_settings_global.down,
    name: '20260611_000000_add_store_settings_global',
  },
  {
    up: migration_20260612_071216_snapshot_refresh.up,
    down: migration_20260612_071216_snapshot_refresh.down,
    name: '20260612_071216_snapshot_refresh',
  },
  {
    up: migration_20260612_072715_add_in_person_manual_payment.up,
    down: migration_20260612_072715_add_in_person_manual_payment.down,
    name: '20260612_072715_add_in_person_manual_payment',
  },
  {
    up: migration_20260612_080233_add_order_lane_statuses.up,
    down: migration_20260612_080233_add_order_lane_statuses.down,
    name: '20260612_080233_add_order_lane_statuses',
  },
  {
    up: migration_20260612_081254_add_order_customer_name.up,
    down: migration_20260612_081254_add_order_customer_name.down,
    name: '20260612_081254_add_order_customer_name',
  },
  {
    up: migration_20260612_090000_backfill_order_customer_names.up,
    down: migration_20260612_090000_backfill_order_customer_names.down,
    name: '20260612_090000_backfill_order_customer_names',
  },
  {
    up: migration_20260612_090026_add_customer_notification_sent_at.up,
    down: migration_20260612_090026_add_customer_notification_sent_at.down,
    name: '20260612_090026_add_customer_notification_sent_at',
  },
  {
    up: migration_20260612_091709_add_announcements_global.up,
    down: migration_20260612_091709_add_announcements_global.down,
    name: '20260612_091709_add_announcements_global',
  },
  {
    up: migration_20260612_233122_add_product_individual_availability.up,
    down: migration_20260612_233122_add_product_individual_availability.down,
    name: '20260612_233122_add_product_individual_availability',
  },
  {
    up: migration_20260613_004258_add_product_mini_price.up,
    down: migration_20260613_004258_add_product_mini_price.down,
    name: '20260613_004258_add_product_mini_price',
  },
  {
    up: migration_20260613_074909_add_product_flavor_selection.up,
    down: migration_20260613_074909_add_product_flavor_selection.down,
    name: '20260613_074909_add_product_flavor_selection',
  },
  {
    up: migration_20260621_000000_add_both_payment_collection_mode.up,
    down: migration_20260621_000000_add_both_payment_collection_mode.down,
    name: '20260621_000000_add_both_payment_collection_mode',
  },
  {
    up: migration_20260629_105210_add_about_nav_toggle.up,
    down: migration_20260629_105210_add_about_nav_toggle.down,
    name: '20260629_105210_add_about_nav_toggle',
  },
  {
    up: migration_20260920_120000_add_announcement_pin_and_date.up,
    down: migration_20260920_120000_add_announcement_pin_and_date.down,
    name: '20260920_120000_add_announcement_pin_and_date',
  },
  {
    up: migration_20260920_180000_add_announcement_archived.up,
    down: migration_20260920_180000_add_announcement_archived.down,
    name: '20260920_180000_add_announcement_archived',
  },
  {
    up: migration_20260920_180000_add_customer_message_consent.up,
    down: migration_20260920_180000_add_customer_message_consent.down,
    name: '20260920_180000_add_customer_message_consent',
  },
  {
    up: migration_20260924_183438_add_flavor_votes.up,
    down: migration_20260924_183438_add_flavor_votes.down,
    name: '20260924_183438_add_flavor_votes',
  },
  {
    up: migration_20260924_190000_add_bakery_updates.up,
    down: migration_20260924_190000_add_bakery_updates.down,
    name: '20260924_190000_add_bakery_updates',
  },
  {
    up: migration_20260925_013001_relax_vote_pick_product.up,
    down: migration_20260925_013001_relax_vote_pick_product.down,
    name: '20260925_013001_relax_vote_pick_product',
  },
  {
    up: migration_20260925_034500_add_store_settings_mailing_address.up,
    down: migration_20260925_034500_add_store_settings_mailing_address.down,
    name: '20260925_034500_add_store_settings_mailing_address',
  },
  {
    up: migration_20260925_044709_add_flavor_poll_opens_at.up,
    down: migration_20260925_044709_add_flavor_poll_opens_at.down,
    name: '20260925_044709_add_flavor_poll_opens_at',
  },
  {
    up: migration_20260925_060000_add_bakery_update_templates.up,
    down: migration_20260925_060000_add_bakery_update_templates.down,
    name: '20260925_060000_add_bakery_update_templates',
  },
  {
    up: migration_20260926_055420_flavor_nudges.up,
    down: migration_20260926_055420_flavor_nudges.down,
    name: '20260926_055420_flavor_nudges',
  },
  {
    up: migration_20261209_120000_add_review_order_link.up,
    down: migration_20261209_120000_add_review_order_link.down,
    name: '20261209_120000_add_review_order_link',
  },
  {
    up: migration_20261209_130000_add_review_rating.up,
    down: migration_20261209_130000_add_review_rating.down,
    name: '20261209_130000_add_review_rating',
  },
  {
    up: migration_20261209_140000_add_review_photos.up,
    down: migration_20261209_140000_add_review_photos.down,
    name: '20261209_140000_add_review_photos',
  },
  {
    up: migration_20261215_200000_add_blessing_boxes.up,
    down: migration_20261215_200000_add_blessing_boxes.down,
    name: '20261215_200000_add_blessing_boxes',
  },
  {
    up: migration_20261216_010000_add_flavor_ideas.up,
    down: migration_20261216_010000_add_flavor_ideas.down,
    name: '20261216_010000_add_flavor_ideas',
  },
];
