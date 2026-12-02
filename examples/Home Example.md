```zyxd
# New ZyxDraw drawing for testing
# (Example changes frequently as I test new features here)
canvas(width=100, height=100)

sky is gradient(angle=0):
  stop(offset=0%, color=red)
  stop(offset=30%, color=green)
  stop(offset=100%, color=blue)
box is rect(width=90, height=10, fill=sky, x=5, y=5)

sky2 is gradient(from=white, to=steelblue, angle=30)
box2 is rect(width=90, height=12, fill=sky2, x=5, y=15, shadow=yes)#, clip-path=wave)

# Path can be written as in SVG data (d attribute)
path1 is path(d="M 77.0,81 C 83.6,84 80.9,60.3 74,69.3 C 70.0,73.8 67.4,78.9 65.3,78.5 S 64.1,75.5 64.1,75.5 C 64.8,66 57.1,59.7 53.6,75.2 C 51.1,84.0 38.1,85.0 35.2,81 A 6.68 6.68 0 0 1 34.5,73.7", fill=none, stroke=sky, x=-24%, y=-59.5%)

# Or in Zyx Draw simple definition style
path1_copy_as_step is path(fill=none, stroke=sky2, x=-24%, y=-38.7%):
  start(77.0, 81)
  curve(74, 69.3, x1=83.6, y1=84, x2=80.9, y2=60.3)
  curve(65.3, 78.5, x1=70.0, y1=73.8, x2=67.4, y2=78.9)
  smooth(64.1, 75.5, x2=64.1, y2=75.5)
  curve(53.6, 75.2, x1=64.8, y1=66, x2=57.1, y2=59.7)
  curve(35.2, 81, x1=51.1, y1=84.0, x2=38.1, y2=85.0)
  arc(34.5, 73.7, r=6.68)
# Both product the same result

text_around_path1_copy is text("Around", along=path1_copy_as_step, start=50%, align=middle, font-size=6, reverse=yes)

ell is ellipse(cx=82, cy=41, rx=8, ry=12, fill=sky, rotate=45)

hatch is pattern(color=gray)
paper is pattern(type=grid, color=#9db7e0, gap=10, background=#f4f8fe)
dots is pattern(type=dots, color=steelblue, size=2)
mesh is pattern(type=cross, color=#c25a24, gap=6)

pattern1 is rect(x=2, y=49, width=15, height=13, fill=hatch, stroke=gray)
pattern2 is rect(x=3.6%, y=65, width=17, height=16, fill=paper, stroke=#9db7e0)
pattern3 is circle(y=46%, x=24, r=10, fill=dots, stroke=steelblue)
pattern4 is ellipse(x=52, y=59%, rx=18, ry=10, fill=none, stroke=mesh, stroke-width=10)

wave is clip():
  path():
    start(0, 4)
    curve(45, 4, x1=15, y1=-2, x2=30, y2=10)
    smooth(90, 4, x2=75, y2=10)
    line(90, 10)
    line(0, 10)
    close
```


