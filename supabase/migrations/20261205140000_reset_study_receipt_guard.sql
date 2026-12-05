-- A scope cascade can reach a receipt created after T0. Receipts are minimal,
-- but their deletion must still respect the frozen target set and change guard.
create trigger aaa_reset_guard before insert or update or delete on um.study_operations
 for each row execute function um.guard_reset_mutation();
