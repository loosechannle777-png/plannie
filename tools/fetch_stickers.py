"""Download a curated set of Microsoft Fluent Emoji 3D images (MIT licence) and turn them into
small WebP stickers for Plannie.

usage: python -I tools/fetch_stickers.py <tree.json> <out_dir> <catalog.js>
  tree.json  = output of  gh api "repos/microsoft/fluentui-emoji/git/trees/main?recursive=1"
  out_dir    = web/stickers/f
  catalog.js = web/js/sticker-data.js  (generated list the app reads)
"""
import io, json, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")

# Category id, Thai label, then the Fluent folder names (CLDR names, case-insensitive).
CATS = [
 ("feel", "อารมณ์", """Smiling face with hearts|Smiling face with heart-eyes|Face blowing a kiss|Grinning face with big eyes|
  Beaming face with smiling eyes|Smiling face with smiling eyes|Grinning squinting face|Smiling face with halo|Partying face|
  Star-struck|Hugging face|Face with tears of joy|Winking face|Face savoring food|Smiling face with sunglasses|Nerd face|
  Zany face|Pleading face|Face holding back tears|Smiling face with tear|Loudly crying face|Crying face|Pouting face|Angry face|
  Face with steam from nose|Exploding head|Thinking face|Shushing face|Yawning face|Sleeping face|Hot face|Cold face|
  Woozy face|Relieved face|Melting face|Saluting face|Upside-down face|Smiling cat with heart-eyes|Grinning cat|Ghost|Alien|Robot"""),
 ("heart", "หัวใจ & ดาว", """Red heart|Pink heart|Orange heart|Yellow heart|Green heart|Blue heart|Light blue heart|Purple heart|
  White heart|Brown heart|Sparkling heart|Growing heart|Heart with ribbon|Two hearts|Revolving hearts|Heart with arrow|
  Beating heart|Heart decoration|Heart exclamation|Love letter|Kiss mark|Sparkles|Star|Glowing star|Dizzy|Shooting star|
  Crown|Gem stone|Ribbon|Hundred points|Fire|Rainbow"""),
 ("hand", "มือ", """Thumbs up|OK hand|Clapping hands|Waving hand|Folded hands|Victory hand|Love-you gesture|
  Hand with index finger and thumb crossed|Heart hands|Raising hands|Flexed biceps|Writing hand|Handshake|Pinching hand|
  Backhand index pointing right"""),
 ("nature", "ธรรมชาติ & อากาศ", """Sun|Sun with face|Sun behind small cloud|Sun behind cloud|Cloud|Cloud with rain|
  Cloud with lightning and rain|Umbrella with rain drops|Snowflake|Snowman|Crescent moon|New moon face|Full moon face|
  Cherry blossom|Hibiscus|Sunflower|Tulip|Rose|Blossom|Bouquet|Four leaf clover|Seedling|Herb|Potted plant|Maple leaf|
  Fallen leaf|Cactus|Palm tree|Evergreen tree|Mushroom|Water wave|Droplet|Spiral shell|Globe showing Asia-Australia|Volcano"""),
 ("animal", "สัตว์น่ารัก", """Cat face|Dog face|Rabbit face|Bear|Panda|Koala|Hamster|Mouse face|Fox|Tiger face|Lion|Cow face|
  Pig face|Frog|See-no-evil monkey|Hatching chick|Front-facing baby chick|Penguin|Owl|Unicorn|Turtle|Tropical fish|Dolphin|
  Spouting whale|Octopus|Butterfly|Honeybee|Lady beetle|Snail|Duck|Hedgehog|Sloth|Otter|Swan|Flamingo|Black cat|Paw prints"""),
 ("food", "อาหาร & ขนม", """Strawberry|Cherries|Peach|Watermelon|Grapes|Banana|Pineapple|Mango|Red apple|Lemon|Avocado|
  Shortcake|Birthday cake|Cupcake|Doughnut|Cookie|Chocolate bar|Candy|Lollipop|Custard|Shaved ice|Ice cream|Soft ice cream|
  Pancakes|Waffle|Croissant|Bread|Hamburger|French fries|Pizza|Sushi|Steaming bowl|Spaghetti|Cooked rice|Rice ball|Dango|
  Bento box|Fried shrimp|Popcorn|Bubble tea|Hot beverage|Teacup without handle|Tropical drink|Cup with straw|Glass of milk|
  Honey pot|Cooking"""),
 ("study", "เรียน & ทำงาน", """Books|Open book|Green book|Blue book|Orange book|Notebook|Notebook with decorative cover|Memo|
  Pencil|Fountain pen|Crayon|Paintbrush|Straight ruler|Triangular ruler|Paperclip|Pushpin|Round pushpin|Scissors|
  Graduation cap|Backpack|Laptop|Desktop computer|Mobile phone|Calendar|Spiral calendar|Tear-off calendar|Card index dividers|
  Clipboard|Bar chart|Chart increasing|Light bulb|Atom symbol|Microscope|Telescope|Test tube|DNA|Magnet|Battery|Satellite|
  Satellite antenna|Magnifying glass tilted left|Abacus|Alarm clock|Hourglass done|Stopwatch|Briefcase|Envelope|Package|
  Bookmark tabs|Brain|School"""),
 ("play", "กิจกรรม & สุขภาพ", """Soccer ball|Basketball|Volleyball|Badminton|Tennis|Ping pong|Bowling|Person running|
  Person biking|Person swimming|Person in lotus position|Person lifting weights|Bicycle|Trophy|Sports medal|1st place medal|
  Video game|Joystick|Headphone|Musical notes|Microphone|Guitar|Musical keyboard|Artist palette|Camera with flash|Clapper board|
  Admission tickets|Game die|Puzzle piece|Kite|Pill|Stethoscope|Adhesive bandage|Tooth|Lotion bottle|Bed|Zzz|Bathtub"""),
 ("party", "ฉลอง & เทศกาล", """Party popper|Confetti ball|Balloon|Wrapped gift|Christmas tree|Santa Claus|Jack-o-lantern|
  Fireworks|Sparkler|Firecracker|Red envelope|Red paper lantern|Moon viewing ceremony|Tanabata tree|Carp streamer|Wind chime|
  Bell|Mirror ball|Clinking glasses|Bottle with popping cork"""),
 ("travel", "เที่ยว & สถานที่", """Airplane|Rocket|Automobile|Bus|Bullet train|Ship|Sailboat|Motor scooter|Kick scooter|World map|
  Compass|Camping|Beach with umbrella|Desert island|Mount fuji|Snow-capped mountain|Ferris wheel|Roller coaster|Carousel horse|
  House|House with garden|Office building|Hospital|Convenience store|Castle|Tent|Luggage|Night with stars|Sunrise|Sunset|
  Milky way|Fountain|Tokyo tower"""),
 ("cute", "ของน่ารัก", """Teddy bear|Lipstick|Ring|Handbag|Purse|Dress|T-shirt|Billed cap|Sunglasses|Kimono|High-heeled shoe|
  Running shoe|Socks|Scarf|Closed umbrella|Candle|Bubbles|Magic wand|Crystal ball|Shopping bags|Money bag|Money with wings|Coin|
  Credit card|Shopping cart|Key|Old key|Locked|Mirror|Teapot|Thread|Yarn|Sewing needle|Nesting dolls"""),
 ("mark", "สัญลักษณ์", """Check mark button|Check mark|Cross mark|Red exclamation mark|Red question mark|Double exclamation mark|
  Warning|No entry|Prohibited|Stop sign|Megaphone|Loudspeaker|Speech balloon|Thought balloon|Right anger bubble|Collision|
  Anger symbol|Sweat droplets|Dashing away|Musical note|Peace symbol|Infinity|SOS button|NEW button|FREE button|UP! button|
  COOL button|OK button|TOP arrow|SOON arrow|Triangular flag|Chequered flag|Hourglass not done|Bell with slash|Recycling symbol"""),
]

def slug(name):
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")

def main(tree_path, out_dir, catalog_path):
    tree = json.load(open(tree_path, encoding="utf-8"))["tree"]
    by_folder = {}
    for t in tree:
        p = t["path"]
        if not (p.endswith("_3d.png") or p.endswith("_3d_default.png")):
            continue
        folder = p.split("/")[1].lower()
        # prefer the plain 3D file over skin-tone variants
        if folder not in by_folder or p.endswith("_3d.png") or "/Default/" in p:
            if "/Default/" in p or p.endswith("_3d.png") or folder not in by_folder:
                by_folder[folder] = p
    os.makedirs(out_dir, exist_ok=True)
    catalog, missing, seen = [], [], set()
    total = 0
    for cid, label, names in CATS:
        items = []
        for raw in names.split("|"):
            name = " ".join(raw.split())
            key = name.lower()
            p = by_folder.get(key)
            if not p:
                missing.append(name)
                continue
            s = slug(name)
            items.append(s)
            if s in seen:
                continue
            seen.add(s)
            dst = os.path.join(out_dir, s + ".webp")
            if not os.path.exists(dst):
                url = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/" + urllib.parse.quote(p)
                for attempt in range(3):
                    try:
                        data = urllib.request.urlopen(url, timeout=30).read()
                        break
                    except Exception as e:
                        print("retry", name, e)
                        time.sleep(2)
                else:
                    missing.append(name + " (download)")
                    items.pop()
                    continue
                im = Image.open(io.BytesIO(data)).convert("RGBA")
                bbox = im.getchannel("A").getbbox()
                if bbox:
                    im = im.crop(bbox)
                # square canvas with a little padding so every sticker sits the same way
                side = max(im.size)
                canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
                canvas.paste(im, ((side - im.size[0]) // 2, (side - im.size[1]) // 2))
                canvas = canvas.resize((160, 160), Image.LANCZOS)
                canvas.save(dst, "WEBP", quality=84, method=6)
            total += os.path.getsize(dst)
        catalog.append({"id": cid, "label": label, "items": items})
    with open(catalog_path, "w", encoding="utf-8") as f:
        f.write("// generated by tools/fetch_stickers.py — Microsoft Fluent Emoji 3D (MIT licence)\n")
        f.write("export const FLUENT = " + json.dumps(catalog, ensure_ascii=False, indent=0) + ";\n")
    print("stickers:", len(seen), "size KB:", total // 1024)
    print("missing:", missing)

if __name__ == "__main__":
    main(*sys.argv[1:4])
