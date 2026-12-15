alter table um.repertoire_reference_relations add column batch_id uuid references um.repertoire_imports(id);
create trigger memory_epoch_changed after insert or update or delete on um.repertoire_reference_relations for each row execute function um.bump_private_story_epoch();
