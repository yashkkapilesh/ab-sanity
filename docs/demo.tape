# Record a terminal demo GIF with vhs (https://github.com/charmbracelet/vhs):
#   vhs docs/demo.tape
Output docs/demo.gif
Set FontSize 15
Set Width 1200
Set Height 820
Set TypingSpeed 40ms

Type "npx ab-sanity examples/checkout-peeking.json"
Enter
Sleep 5s
Type "clear && npx ab-sanity --control 50000/2000 --treatment 50000/2300 --mde 5% --days 14"
Enter
Sleep 4s
