#!/usr/bin/env python3
"""otoge-db から songs.json と songinfo.json を作る・新しい曲を足す。

使い方（json がなければ一から作る）:
    python update_songs.py            確認だけ（書き換えない）
    python update_songs.py --write    実際に書き換える

すでに入っている値は変えない。足りない曲と、空いている項目だけ足す。
"""
import argparse, json, os, urllib.request

URL = "https://raw.githubusercontent.com/zvuc/otoge-db/main/maimai/data/music-ex.json"
GENRE = {"POPS＆アニメ": 1, "niconico＆ボーカロイド": 2, "東方Project": 3,
         "ゲーム＆バラエティ": 4, "maimai": 5, "オンゲキ＆CHUNITHM": 6}

# バージョン番号の上3桁とバージョン名
VERSIONS = {
    "100": "maimai",
    "110": "maimai PLUS",
    "120": "maimai GreeN",
    "130": "maimai GreeN PLUS",
    "140": "maimai ORANGE",
    "150": "maimai ORANGE PLUS",
    "160": "maimai PiNK",
    "170": "maimai PiNK PLUS",
    "180": "maimai MURASAKi",
    "185": "maimai MURASAKi PLUS",
    "190": "maimai MiLK",
    "195": "maimai MiLK PLUS",
    "199": "maimai FiNALE",
    "200": "maimai でらっくす",
    "205": "maimai でらっくす PLUS",
    "210": "maimai でらっくす Splash",
    "215": "maimai でらっくす Splash PLUS",
    "220": "maimai でらっくす UNiVERSE",
    "225": "maimai でらっくす UNiVERSE PLUS",
    "230": "maimai でらっくす FESTiVAL",
    "235": "maimai でらっくす FESTiVAL PLUS",
    "240": "maimai でらっくす BUDDiES",
    "245": "maimai でらっくす BUDDiES PLUS",
    "250": "maimai でらっくす PRiSM",
    "255": "maimai でらっくす PRiSM PLUS",
    "260": "maimai でらっくす CiRCLE",
    "265": "maimai でらっくす CiRCLE PLUS",
    "270": "maimai でらっくす MAGiCAL"
}


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def integer(v):
    n = num(v)
    return None if n is None else int(n)


def level(c):
    tens = round(c * 10)
    base, plus = tens // 10, tens % 10 >= 6
    return (f"{base}+", base + 0.5) if plus else (str(base), float(base))


def chart(song, p):
    out = {}
    if song.get(p + "_designer") not in (None, "", "-"):
        out["d"] = song[p + "_designer"]
    notes = [integer(song.get(f"{p}_notes_{k}")) for k in ("tap", "hold", "slide", "touch", "break")]
    notes.append(integer(song.get(p + "_notes")))
    if any(n is not None for n in notes):
        out["n"] = notes
    return out


def update(source, songs, info):
    have = {(s["name"], s["type"]): s for s in songs}
    added, filled, skipped = [], [], []
    for m in source:
        genre = GENRE.get(m.get("catcode"))
        if genre is None:          # 宴会場などは対象外
            continue
        for prefix, kind in (("dx_", "DX"), ("", "ST")):
            if not m.get(prefix + "lev_mas"):
                continue
            name, key = m["title"], f'{m["title"]}|{kind}'
            c = num(m.get(prefix + "lev_mas_i"))
            rc = num(m.get(prefix + "lev_remas_i"))

            if (name, kind) not in have:
                ver, date = VERSIONS.get(m["version"][:3]), integer(m.get("date_added"))
                if c is None or ver is None or not date:
                    skipped.append(key)
                    continue
                lv, lvv = level(c)
                s = {"name": name, "type": kind, "ver": ver, "lv": lv, "lvv": lvv, "c": c}
                if rc is not None:
                    s["rm"], s["rmv"] = level(rc)
                    s["rc"] = rc
                s.update(g=genre, d=date)
                songs.append(s)
                have[(name, kind)] = s
                added.append(key)

            new = {"a": m.get("artist"), "b": num(m.get("bpm")), "cat": m["catcode"], "s": {}}
            for short, diff in (("mas", "mas"), ("rem", "remas")):
                data = chart(m, f"{prefix}lev_{diff}")
                if data:
                    new["s"][short] = data

            if key not in info:
                info[key] = {k: v for k, v in new.items() if v not in (None, "")}
                if key not in added:
                    filled.append(key)
                continue
            old, changed = info[key], False
            for k in ("a", "b", "cat"):
                if old.get(k) in (None, "") and new[k] not in (None, ""):
                    old[k], changed = new[k], True
            for short, data in new["s"].items():
                target = old.setdefault("s", {}).setdefault(short, {})
                for k, v in data.items():
                    if target.get(k) in (None, ""):
                        target[k], changed = v, True
                    elif k == "n":
                        merged = [a if a is not None else b for a, b in zip(target[k], v)]
                        if merged != target[k]:
                            target[k], changed = merged, True
            if changed:
                filled.append(key)
    return added, filled, skipped


def save(path, text):
    with open(path + ".tmp", "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    os.replace(path + ".tmp", path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true", help="実際に書き換える")
    ap.add_argument("--dir", default=".", help="songs.json があるフォルダ")
    ap.add_argument("--source", help="ダウンロード済みの music-ex.json を使う")
    args = ap.parse_args()

    if args.source:
        with open(args.source, encoding="utf-8") as f:
            source = json.load(f)
    else:
        with urllib.request.urlopen(URL, timeout=60) as r:
            source = json.load(r)

    paths = [os.path.join(args.dir, n) for n in ("songs.json", "songinfo.json")]
    # ファイルがなければ、空の状態から作る
    os.makedirs(args.dir, exist_ok=True)
    data = []
    for p, empty in zip(paths, ([], {})):
        if os.path.exists(p):
            with open(p, encoding="utf-8") as f:
                data.append(json.load(f))
        else:
            data.append(empty)
    songs, info = data

    added, filled, skipped = update(source, songs, info)
    for title, items in (("追加する曲", added), ("詳細を補う曲", filled),
                         ("足せなかった曲（定数などが未掲載）", skipped)):
        print(f"{title}: {len(items)}件")
        for x in items[:30]:
            print("  " + x)

    if not args.write:
        print("\n確認のみです。書き換えるには --write を付けてください。")
        return
    dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    if added:
        save(paths[0], dump(songs))
    if added or filled:
        save(paths[1], dump(info))
    print("\n保存しました。")


if __name__ == "__main__":
    main()
