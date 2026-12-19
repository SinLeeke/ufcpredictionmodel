"""Pruebas de src/espn.py: traducción ESPN -> formato UFCStats e identidades, sin red."""
import unittest

from src import espn


class Metodo(unittest.TestCase):

    def test_tipos_de_resultado_vistos_en_espn(self):
        casos = {
            ("kotko", "KO/TKO"): ("KO/TKO", "KO/TKO"),
            ("tko---doctors-stoppage", "TKO - Doctor's Stoppage"): ("KO/TKO", "KO/TKO"),
            ("submission", "Submission"): ("Submission", "SUB"),
            ("decision---unanimous", "Decision - Unanimous"): ("Decision", "U-DEC"),
            ("decision---split", "Decision - Split"): ("Decision", "S-DEC"),
            ("decision---majority", "Decision - Majority"): ("Decision", "M-DEC"),
            ("no-contest", "No Contest"): ("Other", "CNC"),
            ("dq", "DQ"): ("Other", "DQ"),
        }
        for (name, display), esperado in casos.items():
            self.assertEqual(espn.metodo({"name": name, "displayName": display}), esperado, name)

    def test_empate_no_inventa_el_tipo_de_decision(self):
        self.assertEqual(espn.metodo({"name": "draw", "displayName": "Draw"}), ("Decision", ""))

    def test_sin_resultado(self):
        self.assertEqual(espn.metodo(None), ("Other", ""))

    def test_categorias_femeninas_y_catchweight(self):
        self.assertEqual(espn.categoria("W Strawweight"), "Women's Strawweight")
        self.assertEqual(espn.categoria("W Flyweight"), "Women's Flyweight")
        self.assertEqual(espn.categoria("W Bantamweight"), "Women's Bantamweight")
        self.assertEqual(espn.categoria("Catchweight"), "Catch Weight")
        self.assertEqual(espn.categoria("Lightweight"), "Lightweight")


class Fechas(unittest.TestCase):

    def test_cartelera_americana_que_cruza_medianoche_utc_queda_en_su_dia(self):
        self.assertEqual(str(espn.fecha_evento("2026-11-08T01:00Z")), "2026-11-07")

    def test_eventos_en_asia_y_europa(self):
        self.assertEqual(str(espn.fecha_evento("2026-10-24T14:00Z")), "2026-10-24")
        self.assertEqual(str(espn.fecha_evento("2026-12-05T15:00Z")), "2026-12-05")

    def test_nacimiento_en_formato_de_ficha(self):
        self.assertEqual(espn.dob_texto("1989-10-17T07:00Z"), "Oct 17, 1989")
        self.assertEqual(espn.dob_texto(None), "")


def _stats(**valores):
    return {"splits": {"categories": [{"name": "general", "stats": [
        {"name": k, "value": v} for k, v in valores.items()]}]}}


class Estadisticas(unittest.TestCase):

    def test_columnas_y_desglose_por_zona_y_posicion(self):
        # Números reales de Christian Edwards (2026-09-26), que coinciden con UFCStats.
        s = espn.stats_peleador(_stats(
            knockDowns=1, sigStrikesLanded=59, sigStrikesAttempted=94,
            totalStrikesLanded=85, totalStrikesAttempted=120,
            takedownsLanded=0, takedownsAttempted=2, submissions=0, reversals=0,
            timeInControl=162,
            sigDistanceHeadStrikesLanded=30, sigDistanceHeadStrikesAttempted=58,
            sigClinchHeadStrikesLanded=4, sigClinchHeadStrikesAttempted=5,
            sigGroundHeadStrikesLanded=3, sigGroundHeadStrikesAttempted=4,
            sigGroundBodyStrikesLanded=1, sigGroundBodyStrikesAttempted=1,
        ))
        self.assertEqual(s["kd"], 1)
        self.assertEqual((s["sig_landed"], s["sig_att"]), (59, 94))
        self.assertEqual(s["ctrl_sec"], 162)
        self.assertEqual((s["head_landed"], s["head_att"]), (37, 67))
        self.assertEqual((s["ground_landed"], s["ground_att"]), (4, 5))
        self.assertEqual((s["clinch_landed"], s["distance_landed"]), (4, 30))

    def test_sin_estadisticas_devuelve_none_para_reintentar(self):
        self.assertIsNone(espn.stats_peleador(None))
        self.assertIsNone(espn.stats_peleador({"splits": {"categories": []}}))


class Identidad(unittest.TestCase):

    def setUp(self):
        eventos = {"http://ufcstats.com/event-details/x": [
            {"fighter_a": "Ilimbek Akylbek", "fighter_b": "Mahammadali Osmanli", "date": "September 26, 2026"},
            {"fighter_a": "Jiri Prochazka", "fighter_b": "Raul Rosas Jr.", "date": "September 26, 2026"},
        ]}
        fichas = {
            "a": {"name": "Ilimbek Akylbek", "dob": "Jan 01, 1998"},
            "b": {"name": "Mahammadali Osmanli", "dob": "Feb 02, 1999"},
            "c": {"name": "Jiri Prochazka", "dob": "Oct 14, 1992"},
            "d": {"name": "Otro Peleador", "dob": "Feb 02, 1999"},
        }
        self.ids = espn.Identidades(eventos, fichas, {})

    def test_match_exacto_ignora_tildes(self):
        self.assertEqual(self.ids.exacto("Jiří Procházka"), "Jiri Prochazka")

    def test_mismo_nacimiento_y_apellido(self):
        self.assertEqual(self.ids.por_nacimiento("Ilimbek Akylbek Uulu", "Jan 01, 1998"), "Ilimbek Akylbek")
        self.assertEqual(self.ids.por_nacimiento("Mehemmedeli Osmanli", "Feb 02, 1999"), "Mahammadali Osmanli")

    def test_mismo_nacimiento_sin_nombre_en_comun_no_une(self):
        self.assertIsNone(self.ids.por_nacimiento("Fulano Detal", "Feb 02, 1999"))

    def test_sin_nacimiento_no_une(self):
        self.assertIsNone(self.ids.por_nacimiento("Ilimbek Akylbek Uulu", ""))

    def test_nombre_nuevo_sin_tildes_como_ufcstats(self):
        self.assertEqual(espn.nombre_ascii("Norbert Növényi Jr."), "Norbert Novenyi Jr.")
        self.assertEqual(espn.nombre_ascii("Jan Błachowicz"), "Jan Blachowicz")


class _ClienteFalso:
    """Responde como ESPN para un evento de dos peleas."""

    def __init__(self):
        self.peticiones = 0

    def get(self, url, params=None):
        self.peticiones += 1
        if url.endswith("/status"):
            if "/competitions/2" in url:
                return {"period": 3, "displayClock": "5:00",
                        "result": {"name": "decision---split", "displayName": "Decision - Split"}}
            return {"period": 1, "displayClock": "0:58", "result": {"name": "kotko"}}
        if url.endswith("/statistics"):
            return _stats(sigStrikesLanded=10, sigStrikesAttempted=20)
        if "/athletes/" in url:
            return {"fullName": "Nuevo Debutante", "dateOfBirth": "2000-05-05T07:00Z",
                    "height": 70, "reach": 72, "stance": {"text": "Southpaw"}}
        return None


class Evento(unittest.TestCase):

    def test_ganador_primero_como_ufcstats_y_debutante_con_ficha(self):
        ids = espn.Identidades({"u": [{"fighter_a": "Charles Oliveira", "fighter_b": "X Y"}]},
                               {"f": {"name": "Charles Oliveira", "dob": "Oct 17, 1989"}}, {})
        fichas, avisos = {}, []
        ev = {"id": "9", "name": "UFC 335: Oliveira vs. Lopes", "date": "2026-12-12T22:00Z",
              "competitions": [
                  {"id": "1", "status": {"type": {"completed": True}}, "type": {"abbreviation": "Lightweight"},
                   "competitors": [{"id": "10", "winner": False, "athlete": {"fullName": "Charles Oliveira"}},
                                   {"id": "11", "winner": True, "athlete": {"fullName": "Nuevo Debutante"}}]},
                  {"id": "2", "status": {"type": {"completed": False}}, "competitors": []},
              ]}
        peleas, stats, completo = espn.bajar_evento(_ClienteFalso(), ev, ids, fichas, avisos)
        self.assertFalse(completo)                     # la 2ª pelea no terminó
        self.assertEqual(len(peleas), 1)
        p = peleas[0]
        self.assertEqual((p["fighter_a"], p["fighter_b"], p["winner"]),
                         ("Nuevo Debutante", "Charles Oliveira", "Nuevo Debutante"))
        self.assertEqual((p["method"], p["method_detail"], p["round"], p["time"]), ("KO/TKO", "KO/TKO", "1", "0:58"))
        self.assertEqual(p["date"], "December 12, 2026")
        self.assertEqual([r["fighter"] for r in stats[p["fight_url"]]], ["Nuevo Debutante", "Charles Oliveira"])
        # Solo el debutante recibe ficha; la de Oliveira (UFCStats) no se toca.
        self.assertEqual([f["name"] for f in fichas.values()], ["Nuevo Debutante"])
        f = next(iter(fichas.values()))
        self.assertEqual((f["dob"], f["height_cm"], f["reach_cm"], f["stance"]),
                         ("May 05, 2000", 177.8, 182.9, "Southpaw"))


class Duplicados(unittest.TestCase):

    def test_un_dia_cubierto_por_ufcstats_no_entra_dos_veces(self):
        from src.ufcstats_events import claves_vigentes
        cache = {
            "http://ufcstats.com/event-details/a": [{"date": "September 26, 2026"}],
            "espn:evento/1": [{"date": "September 26, 2026"}],
            "espn:evento/2": [{"date": "October 03, 2026"}],
        }
        self.assertEqual(claves_vigentes(cache),
                         ["http://ufcstats.com/event-details/a", "espn:evento/2"])


class _ClienteSincronizar:
    """Simula scoreboard + status + stats + atletas de ESPN para pruebas sin red."""

    def __init__(self, eventos, atletas=None):
        self.eventos = eventos
        self.atletas = atletas or {}
        self.peticiones = 0

    def get(self, url, params=None):
        self.peticiones += 1
        if url.endswith("/scoreboard"):
            return {"events": self.eventos}
        if url.endswith("/status"):
            return {"period": 1, "displayClock": "1:42", "result": {"name": "kotko"}}
        if url.endswith("/statistics"):
            return _stats(knockDowns=1, sigStrikesLanded=22, sigStrikesAttempted=35,
                          totalStrikesLanded=28, totalStrikesAttempted=42,
                          takedownsLanded=0, takedownsAttempted=0, submissions=0, reversals=0,
                          timeInControl=15)
        if "/athletes/" in url:
            aid = url.rsplit("/", 1)[-1]
            return self.atletas.get(aid, {
                "fullName": f"Peleador {aid}", "dateOfBirth": "1999-03-15T07:00Z",
                "height": 71, "reach": 73, "stance": {"text": "Orthodox"},
            })
        return None


class ContenderSeries(unittest.TestCase):

    def test_clasificacion_dwcs_excluye_ufc_y_tuf(self):
        self.assertTrue(espn.es_evento_dwcs("Dana White's Contender Series: Season 10, Week 1"))
        self.assertTrue(espn.es_evento_dwcs("DWCS 2026 Week 3"))
        self.assertFalse(espn.es_evento_dwcs("UFC 335: Oliveira vs. Lopes"))
        self.assertFalse(espn.es_evento_dwcs("UFC Fight Night: Allen vs. Duncan"))
        self.assertFalse(espn.es_evento_dwcs("The Ultimate Fighter 31 Semifinal"))

    def test_sincronizar_dwcs_separa_tablas_y_deja_ufcstats_identico(self):
        import json
        import os
        import tempfile
        from datetime import date
        from pathlib import Path
        from unittest import mock

        from src import storage as DB, ufcstats_events, ufcstats_fightstats

        with tempfile.TemporaryDirectory() as td:
            db_file = Path(td) / "test.db"
            with mock.patch.dict(os.environ, {"UFC_DB": str(db_file)}):
                # Estado inicial: 1 pelea UFC en caché y CSVs.
                ufc_ev = {
                    "http://ufcstats.com/event-details/u1": [{
                        "event": "UFC 330: Test", "date": "August 01, 2026",
                        "fighter_a": "Veterano A", "fighter_b": "Veterano B",
                        "winner": "Veterano A", "method": "Decision", "method_detail": "U-DEC",
                        "round": "3", "time": "5:00", "weight_class": "Lightweight",
                        "fight_url": "http://ufcstats.com/fight-details/f1",
                    }]
                }
                ufc_st = {
                    "http://ufcstats.com/fight-details/f1": [
                        {"fight_url": "http://ufcstats.com/fight-details/f1", "fighter": "Veterano A",
                         "kd": 0.0, "sig_landed": 40.0, "sig_att": 80.0, "total_landed": 50.0, "total_att": 90.0,
                         "td_landed": 1.0, "td_att": 2.0, "sub_att": 0.0, "rev": 0.0, "ctrl_sec": 60.0},
                        {"fight_url": "http://ufcstats.com/fight-details/f1", "fighter": "Veterano B",
                         "kd": 0.0, "sig_landed": 20.0, "sig_att": 60.0, "total_landed": 25.0, "total_att": 65.0,
                         "td_landed": 0.0, "td_att": 1.0, "sub_att": 0.0, "rev": 0.0, "ctrl_sec": 10.0},
                    ]
                }
                DB.write_text(espn.EVENTS_CACHE, json.dumps(ufc_ev), encoding="utf-8")
                DB.write_text(espn.STATS_CACHE, json.dumps(ufc_st), encoding="utf-8")
                ufcstats_events.escribir_csv(ufc_ev)
                ufcstats_fightstats.escribir_csv(ufc_ev, ufc_st)
                antes_fights = DB.read_bytes(ufcstats_events.FIGHTS_CSV)
                antes_stats = DB.read_bytes(ufcstats_fightstats.STATS_CSV)

                ev_dwcs = {
                    "id": "7001", "name": "Dana White's Contender Series: Season 10, Week 1",
                    "date": "2026-08-11T23:00Z",
                    "competitions": [{
                        "id": "8001", "status": {"type": {"completed": True}},
                        "type": {"abbreviation": "Lightweight"},
                        "competitors": [
                            {"id": "501", "winner": True, "athlete": {"fullName": "Prospecto Uno"}},
                            {"id": "502", "winner": False, "athlete": {"fullName": "Rival Regional"}},
                        ],
                    }],
                }
                cli = _ClienteSincronizar([ev_dwcs], atletas={
                    "501": {"fullName": "Prospecto Uno", "dateOfBirth": "2001-04-10T07:00Z",
                            "height": 70, "reach": 72, "stance": {"text": "Southpaw"}},
                    "502": {"fullName": "Rival Regional", "dateOfBirth": "1998-09-20T07:00Z",
                            "height": 69, "reach": 70, "stance": {"text": "Orthodox"}},
                })
                res = espn.sincronizar(desde=date(2026, 8, 1), hasta=date(2026, 8, 31),
                                       cli=cli, log=lambda _: None)

                self.assertEqual(res["eventos"], 0)
                self.assertEqual(res["dwcs_eventos"], 1)
                self.assertEqual(res["dwcs_peleas_nuevas"], 1)
                # ufcstats_fights.csv y ufcstats_fight_stats.csv quedan idénticos byte a byte.
                self.assertEqual(DB.read_bytes(ufcstats_events.FIGHTS_CSV), antes_fights)
                self.assertEqual(DB.read_bytes(ufcstats_fightstats.STATS_CSV), antes_stats)

                # DWCS vive en sus tablas aparte con las mismas columnas.
                self.assertTrue(DB.exists(espn.DWCS_FIGHTS_CSV))
                self.assertTrue(DB.exists(espn.DWCS_STATS_CSV))
                df_f = DB.read_csv(espn.DWCS_FIGHTS_CSV)
                df_s = DB.read_csv(espn.DWCS_STATS_CSV)
                self.assertEqual(list(df_f.columns), espn.DWCS_FIGHTS_COLS)
                self.assertEqual(list(df_s.columns), espn.DWCS_STATS_COLS)
                self.assertEqual(len(df_f), 1)
                self.assertEqual(len(df_s), 2)
                self.assertEqual(df_f.iloc[0]["winner"], "Prospecto Uno")

                # Biometría compartida: los peleadores de DWCS quedan en fichas.
                fichas = DB.read_json(espn.FIGHTERS_CACHE)
                self.assertIn("Prospecto Uno", {f["name"] for f in fichas.values()})

                # Segunda corrida: incremental, no vuelve a bajar.
                cli2 = _ClienteSincronizar([ev_dwcs])
                res2 = espn.sincronizar(desde=date(2026, 8, 1), hasta=date(2026, 8, 31),
                                        cli=cli2, log=lambda _: None)
                self.assertEqual(res2["dwcs_eventos"], 0)
                self.assertEqual(cli2.peticiones, 1)

    def test_historial_dwcs_formato_y_rechazo_de_homonimo_ambiguo(self):
        import json
        import os
        import tempfile
        from pathlib import Path
        from unittest import mock

        from src import storage as DB

        with tempfile.TemporaryDirectory() as td:
            db_file = Path(td) / "test.db"
            with mock.patch.dict(os.environ, {"UFC_DB": str(db_file)}):
                dwcs_ev = {
                    "espn:evento/7001": [
                        {
                            "event": "Dana White's Contender Series: Season 10, Week 1",
                            "date": "August 11, 2026",
                            "fighter_a": "Carlos Silva", "fighter_b": "Rival Uno",
                            "winner": "Carlos Silva", "method": "KO/TKO", "method_detail": "KO/TKO",
                            "round": "1", "time": "1:42", "weight_class": "Lightweight",
                            "fight_url": "espn:pelea/8001",
                        },
                        {
                            "event": "Dana White's Contender Series: Season 10, Week 2",
                            "date": "August 18, 2026",
                            "fighter_a": "Mike Davis", "fighter_b": "Rival Dos",
                            "winner": "Mike Davis", "method": "Submission", "method_detail": "SUB",
                            "round": "2", "time": "3:10", "weight_class": "Featherweight",
                            "fight_url": "espn:pelea/8002",
                        },
                    ]
                }
                espn.escribir_dwcs_csv(dwcs_ev, {})

                # Fichas con dos "Mike Davis" distintos (homónimo real) y un único "Carlos Silva".
                fichas = {
                    "u1": {"name": "Carlos Silva", "dob": "Apr 10, 2001"},
                    "u2": {"name": "Mike Davis", "dob": "Oct 07, 1992"},
                    "u3": {"name": "Mike Davis", "dob": "Mar 01, 1985"},
                }
                atletas = {
                    "501": {"nombre": "Carlos Silva", "espn": "Carlos Silva", "como": "nuevo", "dob": "Apr 10, 2001"},
                    "601": {"nombre": "Mike Davis", "espn": "Mike Davis", "como": "exacto", "dob": "Oct 07, 1992"},
                }
                DB.write_text(espn.FIGHTERS_CACHE, json.dumps(fichas), encoding="utf-8")
                DB.write_text(espn.ATLETAS, json.dumps(atletas), encoding="utf-8")

                # Cruce exacto único: devuelve récord y resumen listo para la ficha.
                h = espn.historial_dwcs("Carlos Silva")
                self.assertIsNotNone(h)
                self.assertEqual(h["record"], "1-0")
                self.assertEqual(h["resumen"], "Contender Series: 1-0 (KO, 1.er asalto)")
                # Nombre parcial no matchea (sin fuzzy).
                self.assertIsNone(espn.historial_dwcs("Carlos"))

                # Homónimo ambiguo sin desempate -> None.
                self.assertIsNone(espn.historial_dwcs("Mike Davis"))
                # Con desempate explícito por fecha de nacimiento: sí para el correcto, None para el otro.
                hm = espn.historial_dwcs("Mike Davis", dob="1992-10-07")
                self.assertIsNotNone(hm)
                self.assertEqual(hm["resumen"], "Contender Series: 1-0 (Sumisión, 2.º asalto)")
                self.assertIsNone(espn.historial_dwcs("Mike Davis", dob="1985-03-01"))

                # Si dos IDs de ESPN distintos comparten el mismo nombre, nunca se adivina.
                atletas["602"] = {"nombre": "Mike Davis", "espn": "Mike Davis", "como": "exacto", "dob": "Mar 01, 1985"}
                DB.write_text(espn.ATLETAS, json.dumps(atletas), encoding="utf-8")
                self.assertIsNone(espn.historial_dwcs("Mike Davis"))
                self.assertIsNone(espn.historial_dwcs("Mike Davis", dob="1992-10-07"))


if __name__ == "__main__":
    unittest.main()
