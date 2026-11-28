-- 006 · Las funciones de disparador no se llaman desde fuera
-- Un disparador corre con el permiso de su dueño; nadie más necesita ejecutarlas.
revoke execute on function public.monedas_libro_a_saldo() from public, anon, authenticated;
revoke execute on function public.monedas_libro_inmutable() from public, anon, authenticated;
