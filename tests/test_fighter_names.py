from src.fighter_names import canonical_key, normalize_name, same_fighter


def test_normalize_name_cubre_caracteres_especiales_y_apostrofos_tipograficos():
    assert normalize_name("Jan Błachowicz") == "jan blachowicz"
    assert normalize_name("Jan Blachowicz") == "jan blachowicz"
    assert normalize_name("Łukasz Brzeski") == "lukasz brzeski"
    assert normalize_name("Søren Østergaard") == "soren ostergaard"
    for variante in (
        "Lone'er Kavanagh",
        "Lone\u2019er Kavanagh",
        "Lone\u2018er Kavanagh",
        "Lone`er Kavanagh",
        "Lone\u00b4er Kavanagh",
    ):
        assert normalize_name(variante) == "loneer kavanagh"
        assert canonical_key(variante) == "loneer kavanagh"


def test_canonical_key_guiones_puntos_y_espacios():
    assert canonical_key("Lance Gibson Jr.") == canonical_key("Lance Gibson Jr")
    assert canonical_key("  Jan   Błachowicz  ") == "jan blachowicz"
    assert same_fighter("Jan Błachowicz", "Jan Blachowicz") is True
    assert same_fighter("Lone\u2019er Kavanagh", "Lone'er Kavanagh") is True
    assert same_fighter("Aaron Pico", "Salahdine Parnasse") is False
