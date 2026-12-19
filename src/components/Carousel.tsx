import { useState } from 'react'
import { Box, Card, CardMedia, IconButton, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import CircleIcon from '@mui/icons-material/Circle'
import ArrowForwardIosOutlinedIcon from '@mui/icons-material/ArrowForwardIosOutlined'
import ArrowBackIosOutlinedIcon from '@mui/icons-material/ArrowBackIosOutlined'
import ReactSlick, { CustomArrowProps } from 'react-slick'
import 'slick-carousel/slick/slick.css'
import 'slick-carousel/slick/slick-theme.css'

// react-slick is CommonJS: the bundler's default import is its exports object, with the component under `default`
const Slider = (ReactSlick as unknown as { default?: typeof ReactSlick }).default ?? ReactSlick

interface ICarousel {
  imgUrls: string[],
  scrDimensions: {
    width: number,
    height: number
  },
  maxImgHeight: number,
  maxImgWidth: number
}

function NextArrow(props: CustomArrowProps) {
  const { onClick } = props

  const theme = useTheme()
  const matchesXs = useMediaQuery(theme.breakpoints.down('xs'))

  return (
    <IconButton
      color="secondary"
      size="medium"
      className="slick-arrow"
      aria-label="Next screenshot"
      onClick={onClick}
      style={{
        position: "absolute",
        top: "50%",
        display: "block",
        transform: "translate(0, -50%)",
        right: matchesXs ? -15 : -25,
        height: 40,
        width: 40
      }}
    >
      <ArrowForwardIosOutlinedIcon fontSize="medium" />
    </IconButton>
  )
}

function PrevArrow(props: CustomArrowProps) {
  const { onClick } = props

  const theme = useTheme()
  const matchesXs = useMediaQuery(theme.breakpoints.down('xs'))

  return (
    <IconButton
      color="secondary"
      size="medium"
      className="slick-arrow"
      aria-label="Previous screenshot"
      onClick={onClick}
      style={{
        position: "absolute",
        top: "50%",
        display: "block",
        transform: "translate(0, -50%)",
        left:  matchesXs ? -15 : -25,
        height: 40,
        width: 40,
        zIndex: 1
      }}
    >
      <ArrowBackIosOutlinedIcon fontSize="medium" />
    </IconButton>
  )
}

const Carousel = (props: ICarousel) => {
  const { imgUrls, scrDimensions, maxImgHeight, maxImgWidth } = props

  const [currentSlide, setCurrentSlide] = useState(0)

  const settings = {
    customPaging: function(index: number) {
      return (
        <CircleIcon fontSize="small" color={currentSlide === index ? "primary" : "secondary"} />
      )
    },
    nextArrow: <NextArrow />,
    prevArrow: <PrevArrow />,
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    swipe: true,
    arrows: true,
    autoplay: false,
    adaptiveHeight: true,
    fade: true,
  }

  return (
    <Box
      sx={{
        maxWidth: scrDimensions.width,
        margin: "auto",
      }}
    >
      <Slider {...settings}
        beforeChange={(oldIndex, newIndex) => setCurrentSlide(newIndex)}>
        {imgUrls.map((s, i) => (
          <Card key={i} variant="outlined">
            <CardMedia
              sx={{
                textAlign: "center",
                height: scrDimensions.height,
                width: scrDimensions.width,
                maxHeight: maxImgHeight,
                maxWidth: maxImgWidth,
              }}
              component="img"
              image={s}
              alt={`Screenshot ${i + 1} of ${imgUrls.length}`}
            />
          </Card>
        ))}
      </Slider>
    </Box>
  )
}

export default Carousel
