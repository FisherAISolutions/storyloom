import { getSupabaseClient } from '@/lib/supabase';

async function call(name, args = {}) {
  const { data, error } = await getSupabaseClient().rpc(name, args);
  if (!error) return data;
  if (/REVIEW_PRIVACY/.test(error.message)) throw new Error('Remove contact details, links, identifying information and special formatting.');
  if (/REVIEW_LIMIT/.test(error.message)) throw new Error('Please wait an hour before submitting again.');
  if (/REVIEW_CHANGED|23505/.test(error.message + error.code)) throw new Error('This review changed. Reload before trying again.');
  throw new Error('Could not complete this review request. Please check your access and try again.');
}
export const published = page => call('public_platform_reviews', { p_page: page });
export const mine = () => call('my_platform_review');
export const save = draft => call('save_platform_review', {
  p_alias: draft.alias, p_rating: draft.rating, p_title: draft.title.trim(), p_body: draft.body.trim(),
  p_adult: draft.adult, p_genuine: draft.genuine, p_consent: draft.consent, p_revision: draft.revision,
});
export const remove = id => call('delete_platform_review', { p_id: id });
export const report = (row, reason) => call('report_platform_review', { p_id: row.id, p_revision: row.revision, p_reason: reason });
export const queue = (status, search, page) => call('admin_platform_reviews', { p_status: status, p_search: search, p_page: page });
export const moderate = (row, action, reason) => call('moderate_platform_review', {
  p_id: row.id, p_revision: row.revision, p_action: action, p_reason: reason,
});
