-- The model of users without access, beside the model of paying users (decisions.md D122).
-- Null means the tier's default for them: Claude Haiku 5.5 in the paid tier, the free model in
-- the free tier. Same privileges as the table: server only.
alter table public.ai_models
  add column model_unpaid text check (model_unpaid is null or length(trim(model_unpaid)) > 0);
