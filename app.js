const express = require("express");
const path = require("path");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const app = express();

const userModel = require("./models/user");
const postModel = require("./models/post");
const upload = require("./utils/multer");

app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.render("index");
});

app.get("/login", (req, res) => {
  res.render("login");
});

app.get("/profile", isLoggedIn, async (req, res) => {
  const user = await userModel
    .findOne({ email: req.user.email })
    .populate("posts");
  res.render("profile", { user });
});


app.get('/profile/upload', isLoggedIn, (req, res) => {
  res.render('upload')
});


app.post('/upload', isLoggedIn, upload.single('image'), async (req, res) => {
 let user =  await userModel.findOne({email : req.user.email});
 user.profilepic = req.file.filename;
 await user.save();
 res.redirect('/profile')
});


app.get("/like/:id", isLoggedIn, async (req, res) => {
  const post = await postModel.findOne({ _id: req.params.id }).populate("user");

  if (post.likes.indexOf(req.user.userId) === -1) {
    post.likes.push(req.user.userId);
  } else {
    post.likes.splice(post.likes.indexOf(req.user.userId), 1);
  }

  await post.save();
  res.redirect("/profile");
});

app.get("/edit/:id", isLoggedIn, async (req, res) => {
  const post = await postModel.findOne({ _id: req.params.id }).populate("user");

  res.render("edit", { post });
});


app.post("/update/:id", isLoggedIn, async (req, res) => {
  const post = await postModel
    .findOneAndUpdate(
      { _id: req.params.id },
      { content: req.body.content },
      { new: true }
    )
    .populate("user");

  res.redirect("/profile");
});

app.post("/post", isLoggedIn, async (req, res) => {
  let user = await userModel.findOne({ email: req.user.email });
  let post = await postModel.create({
    user: user._id,
    content: req.body.content,
  });
  user.posts.push(post._id);
  await user.save();
  res.redirect("/profile");
});
app.post("/register", async (req, res) => {
  const { email, password, username, name, age } = req.body;
  let user = await userModel.findOne({ email });

  if (user) return response.status(500).send("User already exists");

  bcrypt.genSalt(10, (err, salt) => {
    bcrypt.hash(password, salt, async (err, hash) => {
      let user = await userModel.create({
        username,
        name,
        age,
        email,
        password: hash,
      });
      let token = jwt.sign({ email, userId: user._id }, "secret");
      res.cookie("token", token);
      res.send("registered");
    });
  });
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  let user = await userModel.findOne({ email });
  if (!user) return res.send("something went wrong");

  bcrypt.compare(password, user.password, (err, result) => {
    if (!result) return res.redirect("/login");
    let token = jwt.sign({ email, userId: user._id }, "secret");
    res.cookie("token", token);

    res.redirect("/profile");
  });
});

app.get("/logout", (req, res) => {
  res.clearCookie("token");
  res.redirect("/");
});

function isLoggedIn(req, res, next) {
  if (req.cookies.token === undefined) res.redirect("/login");
  else {
    let data = jwt.verify(req.cookies.token, "secret");
    req.user = data;
    next();
  }
}

app.listen(3000, () => {
  console.log("Server is running on port 3000");
});
