# Inventario de data/ufc.db (restaurada del 2026-10-04)

Generado por el jefe en la ola 2 para el arquitecto y los builders. Hoy `src/storage.py` guarda cada CSV/JSON como recurso (`_resources`); no hay esquema normalizado.

| Recurso | Tipo | Filas | Columnas (o claves) |
|---|---|---|---|
| `data/processed/cartelera_56b0021fecef0d7a_12c45eb1d867440c_b7a56873.csv` | csv | 9 | fighter_a, fighter_b, segment, es_titulo, titulo_fuente, rango_a, rango_b, weight_class, odds_b, odds_a, bookmaker |
| `data/processed/cartelera_56b0021fecef0d7a_a14aebd3be6e49a7_f5ca38f7.csv` | csv | 9 | fighter_a, fighter_b, segment, es_titulo, titulo_fuente, odds_b, odds_a, bookmaker |
| `data/processed/cartelera_betano_ab9a77a8ca59f998d35b3011.csv` | csv | 12 | fighter_a, fighter_b, segment, es_titulo, titulo_fuente, rango_a, rango_b, perfil_a, perfil_b, weight_class, pais_codigo_a, pais_nombre_a, pais_bandera_a, pais_codigo_b, pais_nombre_b, pais_bandera_b, odds_a, odds_b, odds_a_ko, odds_a_sub, odds_a_dec, odds_b_ko, odds_b_sub, odds_b_dec, odds_a_fin, odds_b_fin |
| `data/processed/cartelera_betano_b1ee4806b68b9f8a5e40572e.csv` | csv | 14 | fighter_a, fighter_b, segment, es_titulo, titulo_fuente, rango_a, rango_b, weight_class, odds_a, odds_b, odds_a_ko, odds_a_sub, odds_a_dec, odds_b_ko, odds_b_sub, odds_b_dec, odds_a_fin, odds_b_fin |
| `data/processed/cartelera_betano_d89e9d53ab058282a8c1bbbc.csv` | csv | 9 | fighter_a, fighter_b, segment, es_titulo, titulo_fuente, rango_a, rango_b, perfil_a, perfil_b, weight_class, pais_codigo_a, pais_nombre_a, pais_bandera_a, pais_codigo_b, pais_nombre_b, pais_bandera_b, odds_a, odds_b, odds_a_ko, odds_a_sub, odds_a_dec, odds_b_ko, odds_b_sub, odds_b_dec, odds_a_fin, odds_b_fin |
| `data/processed/cartelera_da7dcc01312f774c_00fa416431a72c6b_b7a56873.csv` | csv | 14 | fighter_a, fighter_b, segment, es_titulo, titulo_fuente, rango_a, rango_b, weight_class, odds_a, odds_b, bookmaker |
| `data/processed/defense_stats.csv` | csv | 1746 | name, str_def, td_def |
| `data/processed/elo_ratings.csv` | csv | 3074 | weight_class, fighter, elo |
| `data/processed/features.csv` | csv | 14338 | age_diff, reach_diff, height_diff, streak_diff, days_since_last_fight_diff, elo_diff, striking_efficiency_diff, grappling_efficiency_diff, sub_threat_diff, finish_index_diff, fight_finish_potential, stance_southpaw_edge, ctrl_diff, ctrl_vs_def_diff, ground_share_diff, kd_rate_diff, market_edge, date, odds_a, odds_b, fighter_a, fighter_b, odds_a_ko, odds_a_sub, odds_a_dec, odds_b_ko, odds_b_sub, od |
| `data/processed/fighters.csv` | csv | 2241 | name, slpm, str_acc, sapm, str_def, td_avg, td_acc, td_def, sub_avg, age, height_cm, reach_cm, stance, weight_class, streak, days_since_last_fight, win_ko_rate, win_sub_rate, win_dec_rate, lost_by_finish_rate, n_peleas, historial_disponible, ctrl_per_min, opp_ctrl_per_min, ground_share, kd_per15, n_peleas_hist |
| `data/processed/resultados_recientes.json` | json | 2 | firma, eventos |
| `data/processed/ufcstats_bio.csv` | csv | 4628 | fighter_url, name, dob, height_cm, reach_cm, stance |
| `data/processed/ufcstats_fight_stats.csv` | csv | 17776 | fight_url, fighter, kd, sig_landed, sig_att, total_landed, total_att, td_landed, td_att, sub_att, rev, ctrl_sec, head_landed, head_att, body_landed, body_att, leg_landed, leg_att, distance_landed, distance_att, clinch_landed, clinch_att, ground_landed, ground_att, r1_sig, r1_td, date, event, winner, method, weight_class, r2_sig, r2_td, r3_sig, r3_td, r4_sig, r4_td, r5_sig, r5_td, won |
| `data/processed/ufcstats_fights.csv` | csv | 8909 | event, date, fighter_a, fighter_b, winner, method, method_detail, round, time, weight_class, fight_url |
| `data/processed/walkforward_metodo.csv` | csv | 4997 | age_diff, reach_diff, height_diff, streak_diff, days_since_last_fight_diff, elo_diff, striking_efficiency_diff, grappling_efficiency_diff, sub_threat_diff, finish_index_diff, fight_finish_potential, stance_southpaw_edge, ctrl_diff, ctrl_vs_def_diff, ground_share_diff, kd_rate_diff, market_edge, date, odds_a, odds_b, fighter_a, fighter_b, odds_a_ko, odds_a_sub, odds_a_dec, odds_b_ko, odds_b_sub, od |
| `data/processed/walkforward_valor.csv` | csv | 4997 | age_diff, reach_diff, height_diff, streak_diff, days_since_last_fight_diff, elo_diff, striking_efficiency_diff, grappling_efficiency_diff, sub_threat_diff, finish_index_diff, fight_finish_potential, stance_southpaw_edge, ctrl_diff, ctrl_vs_def_diff, ground_share_diff, kd_rate_diff, market_edge, date, odds_a, odds_b, fighter_a, fighter_b, odds_a_ko, odds_a_sub, odds_a_dec, odds_b_ko, odds_b_sub, od |
| `data/raw/bfo_odds.json` | json | 373 | aaron pico, abdul hussein, abdul rakhman yakhyaev, abubakar vagaev, abus magomedov, adrian luna martinetti, adrian yanez, aiemann zahabi, alberto montes, alden coria, aleksandar rakic, alessandro costa |
| `data/raw/cuotas_betano_30d204472b6cd216fad22ca0.csv` | blob | | |
| `data/raw/cuotas_betano_5025f0ae15f0d8daa7de8042.csv` | blob | | |
| `data/raw/cuotas_betano_5e30ff5149449c2ac5e96392.csv` | blob | | |
| `data/raw/cuotas_betano_7416d734641d151ac1ec4381.csv` | blob | | |
| `data/raw/cuotas_betano_cbc9b65f22f755279f33c5e4.csv` | blob | | |
| `data/raw/fotos/indice.json` | json | 250 | alexander volkanovski, movsar evloev, petr yan, merab dvalishvili, ciryl gane, josh hokit, kayla harrison, amanda nunes, natalia silva, wang cong, deiveson figueiredo, payton talbott |
| `data/raw/kaggle_ufc.csv` | csv | 7177 | R_fighter, B_fighter, R_odds, B_odds, R_ev, B_ev, date, location, country, Winner, title_bout, weight_class, gender, no_of_rounds, B_current_lose_streak, B_current_win_streak, B_draw, B_avg_SIG_STR_landed, B_avg_SIG_STR_pct, B_avg_SUB_ATT, B_avg_TD_landed, B_avg_TD_pct, B_longest_win_streak, B_losses, B_total_rounds_fought, B_total_title_bouts, B_win_by_Decision_Majority, B_win_by_Decision_Split,  |
| `data/raw/paises_peleadores.json` | json | 5 | version, atletas, vinculos, fichas, consultas_ufc |
| `data/raw/rankings_oficiales.json` | json | 5 | fecha, fuente, sha256, divisiones, importacion |
| `data/raw/reemplazos_wiki.json` | json | 790 | UFC Fight Night: Ankalaev vs. Guskov, UFC Fight Night: Du Plessis vs. Usman, UFC 329: McGregor vs. Holloway 2, UFC Fight Night: Fiziev vs. Torres, UFC Fight Night: Kape vs. Horiguchi, UFC Freedom 250, UFC Fight Night: Muhammad vs. Bonfim, UFC Fight Night: Song vs. Figueiredo, UFC Fight Night: Allen  |
| `data/raw/sherdog_cache.json` | json | 143 | abubakar vagaev, rizvan kuniev, tyrell fortune, saygid izagakhmaev, axel sola, alvin hines, alden coria, felipe franco, mitch ramirez, tommy mcmillen, alberto montes, austin bashi |
| `data/raw/title_bouts_cache.json` | json | 2 | version, paginas |
| `data/raw/ufc_oficial.json` | json | 3 | version, noticias, eventos |
| `data/raw/ufcstats_cache.json` | json | 162 | magomed ankalaev, bogdan guskov, steve erceg, ramazan temirov, islam dulatov, wellington turman, magomed zaynukov, damian rzepecki, rizvan kuniev, tyrell fortune, abubakar vagaev, saygid izagakhmaev |
| `data/raw/ufcstats_events.json` | json | 790 | http://ufcstats.com/event-details/681d07e328798ec0, http://ufcstats.com/event-details/48544433372ecfa6, http://ufcstats.com/event-details/f354c50b8d63d9b3, http://ufcstats.com/event-details/c8661e204c66f325, http://ufcstats.com/event-details/31e1ea6fe6b682f8, http://ufcstats.com/event-details/fccb0f |
| `data/raw/ufcstats_fighters.json` | json | 4628 | http://ufcstats.com/fighter-details/002ca196477ce572, http://ufcstats.com/fighter-details/001eb2ab0f30e7ea, http://ufcstats.com/fighter-details/003d82fa384ca1d0, http://ufcstats.com/fighter-details/000774e57404d8c7, http://ufcstats.com/fighter-details/0052de90691d4a93, http://ufcstats.com/fighter-de |
| `data/raw/ufcstats_fightstats.json` | json | 8909 | http://ufcstats.com/fight-details/c36cd04f8f560f0a, http://ufcstats.com/fight-details/4ace64aa144389c5, http://ufcstats.com/fight-details/9009ec7b91f2be14, http://ufcstats.com/fight-details/61280e5644189c61, http://ufcstats.com/fight-details/d7070ab1b2144f8d, http://ufcstats.com/fight-details/5ffb25 |
| `models/calibrador_mercado.pkl` | blob | | |
| `models/calibrador_metodo.pkl` | blob | | |
| `models/corte/2024-06-01.pkl` | blob | | |
| `models/corte/2025-11-15.pkl` | blob | | |
| `models/method_xgb.pkl` | blob | | |
| `models/metodo6_xgb.pkl` | blob | | |
| `models/winner_xgb.pkl` | blob | | |
| `models/winner_xgb_split.pkl` | blob | | |
